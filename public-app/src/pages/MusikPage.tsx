import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  balasLaguOsis,
  cekStatusLagu,
  editLaguOsis,
  editLaguSendiri,
  getBatasLagu,
  getLaguCount,
  getRequestLagu,
  hapusLaguOsis,
  hapusLaguSendiri,
  kirimRequestLagu,
  tandaiLaguSelesai,
  type LaguRow,
} from "@/api/komunitas";
import { useAuth } from "@/contexts/AuthContext";
import { EditableText, useSiteEdit } from "@/contexts/SiteEditContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { getDeviceId } from "@/lib/supabase";

const LANGKAH = 30;

function fmtWaktuLagu(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

export default function MusikPage() {
  const { user, isOsis, isSuper, bisa, butuh } = useAuth();
  const { editMode } = useSiteEdit();
  const queryClient = useQueryClient();

  const [ambil, setAmbil] = React.useState(LANGKAH);
  const [judul, setJudul] = React.useState("");
  const [penyanyi, setPenyanyi] = React.useState("");
  const [kata, setKata] = React.useState("");
  const [nama, setNama] = React.useState("");
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [searchQ, setSearchQ] = React.useState("");
  const [filter, setFilter] = React.useState<"semua" | "antrean" | "selesai">("semua");

  // Inline reply state
  const [replyOpenId, setReplyOpenId] = React.useState<number | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [replySaving, setReplySaving] = React.useState(false);

  const formCardRef = React.useRef<HTMLDivElement>(null);
  const listTopRef = React.useRef<HTMLDivElement>(null);

  const statusQuery = useQuery<"BUKA" | "TUTUP">({
    queryKey: ["pengaturan_status_lagu"],
    queryFn: cekStatusLagu,
    staleTime: 60_000,
  });

  const batasQuery = useQuery<number>({
    queryKey: ["pengaturan_batas_lagu"],
    queryFn: getBatasLagu,
    staleTime: 60_000,
  });

  const totalQuery = useQuery<number>({
    queryKey: ["lagu_count"],
    queryFn: getLaguCount,
    staleTime: 60_000,
  });

  const listQuery = useQuery<LaguRow[]>({
    queryKey: ["lagu", ambil],
    queryFn: () => getRequestLagu(ambil),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const status = statusQuery.data || "BUKA";
  const isTutup = status === "TUTUP";
  const batasHarian = batasQuery.data ?? 1;
  const rows = listQuery.data || [];
  const totalServer = totalQuery.data ?? rows.length;
  const doneCount = React.useMemo(() => rows.filter((r) => Boolean(r.selesai)).length, [rows]);

  const filteredRows = React.useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return rows.filter((l) => {
      if (filter === "antrean" && l.selesai) return false;
      if (filter === "selesai" && !l.selesai) return false;
      if (
        q &&
        ![l.judul, l.penyanyi, l.pesan, l.nama, l.balasan].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(q),
        )
      ) {
        return false;
      }
      return true;
    });
  }, [rows, filter, searchQ]);

  const groups = React.useMemo(() => {
    const out: Array<{ key: string; display: string; items: LaguRow[] }> = [];
    let curKey = "";
    let curGroup: { key: string; display: string; items: LaguRow[] } | null = null;
    for (const l of filteredRows) {
      const d = new Date(l.created_at);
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
      curGroup?.items.push(l);
    }
    return out;
  }, [filteredRows]);

  const hasFilter = Boolean(searchQ.trim() || filter !== "semua");
  const sisa = totalServer > rows.length ? totalServer - rows.length : 0;
  const canLoadMore = rows.length >= ambil && (sisa > 0 || totalQuery.data === undefined);
  const deviceId = getDeviceId();
  const canBalasGlobal = isOsis && (isSuper || bisa("lagu"));
  const canKelolaOsis = isOsis && editMode && bisa("lagu");

  const refreshLagu = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["lagu"] }),
      queryClient.invalidateQueries({ queryKey: ["lagu_count"] }),
    ]);
  };

  const batalEdit = () => {
    setEditingId(null);
    setJudul("");
    setPenyanyi("");
    setKata("");
    setNama("");
  };

  const mulaiEdit = (item: LaguRow) => {
    setEditingId(item.id);
    setJudul(item.judul || "");
    setPenyanyi(item.penyanyi || "");
    setKata(item.pesan || "");
    setNama(item.nama || "");
    formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleSubmit = async () => {
    if (isTutup) return;
    const j = judul.trim();
    const p = penyanyi.trim();
    const k = kata.trim();
    const n = nama.trim() || "Anonim";
    if (!j || !p) {
      toast.error("Judul lagu dan penyanyinya diisi dulu yaa!");
      return;
    }
    setSubmitting(true);
    try {
      if (editingId) {
        if (isOsis && user?.id) {
          if (!butuh("lagu")) return;
          await editLaguOsis(user.id, editingId, j, p, k, n);
        } else {
          await editLaguSendiri(editingId, j, p, k, n);
        }
        toast.success("Request lagu berhasil diubah");
        batalEdit();
        await refreshLagu();
        listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        await kirimRequestLagu(j, p, k, n);
        toast.success("Mantap! Lagu kamu masuk playlist.");
        void aktivitasCatat("kirim_lagu", "Musik", `${j} - ${p}`.slice(0, 80), user);
        setJudul("");
        setPenyanyi("");
        setKata("");
        setNama("");
        await refreshLagu();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ERR_TUTUP") {
        void queryClient.invalidateQueries({ queryKey: ["pengaturan_status_lagu"] });
        toast.error("Maaf, request lagu sedang ditutup sementara oleh pengurus OSIS.");
      } else if (msg === "ERR_LIMIT") {
        const lbl = batasHarian > 1 ? `${batasHarian}x/hari` : "1x/hari";
        toast.error(
          `Hanya bisa masukin ${lbl}, dateng besok lagi yaa. Kalo mau ganti tinggal hapus aja musikmu.`,
        );
      } else if (msg === "ERR_EXPIRED") {
        toast.error("Request udah lebih dari 1 jam, udah ga bisa diubah.");
        batalEdit();
        await refreshLagu();
      } else if (msg === "ERR_FORBIDDEN") {
        toast.error("Ini bukan request kamu!");
      } else {
        toast.error("Waduh, gagal terkirim. Cek koneksi lalu coba lagi ya!");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleHapus = async (item: LaguRow) => {
    if (!window.confirm("Yakin mau hapus request lagu ini?")) return;
    try {
      if (isOsis && user?.id) {
        if (!butuh("lagu")) return;
        await hapusLaguOsis(user.id, item.id);
      } else {
        await hapusLaguSendiri(item.id);
      }
      toast.success("Request lagu dihapus");
      await refreshLagu();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ERR_EXPIRED") {
        toast.error("Request udah lebih dari 1 jam, udah ga bisa dihapus.");
      } else if (msg === "ERR_FORBIDDEN") {
        toast.error("Ini bukan request kamu!");
      } else {
        toast.error("Gagal hapus. Cek koneksi lalu coba lagi.");
      }
    }
  };

  const handleTandaiSelesai = async (item: LaguRow, nilai: boolean) => {
    if (!user?.id || !canBalasGlobal || !butuh("lagu")) return;
    try {
      await tandaiLaguSelesai(user.id, item.id, nilai);
      toast.success(nilai ? "Lagu ditandai selesai" : "Tanda selesai dibatalkan");
      await refreshLagu();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menandai");
    }
  };

  const openReply = (item: LaguRow) => {
    if (!canBalasGlobal) {
      toast.error("Cuma super admin / admin lagu yang bisa bales.");
      return;
    }
    setReplyOpenId(item.id);
    setReplyText(String(item.balasan || ""));
  };

  const handleSimpanBalasan = async (item: LaguRow, forceEmpty = false) => {
    if (!user?.id || !canBalasGlobal || !butuh("lagu")) return;
    const val = forceEmpty ? "" : replyText.trim().slice(0, 500);
    const lama = String(item.balasan || "").trim();
    if (val === lama) {
      setReplyOpenId(null);
      return;
    }
    if (!val && lama && !window.confirm("Hapus balasan ini?")) return;
    setReplySaving(true);
    try {
      await balasLaguOsis(user.id, item.id, val);
      toast.success(val ? "Balasan terkirim!" : "Balasan dihapus.");
      setReplyOpenId(null);
      await refreshLagu();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal bales");
    } finally {
      setReplySaving(false);
    }
  };

  const limitSubText = isTutup
    ? "Request lagu sedang ditutup sementara"
    : batasHarian === 0
      ? "Bebas request tanpa batas harian — cek antrean di sebelah"
      : `${batasHarian} request / hari per perangkat — cek antrean di sebelah`;

  return (
    <section className="view active" data-view="musik">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Radio Tarpan</div>
            <h2 className="sec-title">
              Request <span className="red">Lagu</span>
            </h2>
            <p className="sec-sub">
              Request lagu favoritmu buat diputar bareng pas jam istirahat!
            </p>
          </div>
          <div className="sm-head-pills">
            <span className={`sm-stat-pill ${isTutup ? "red" : "mint"}`} id="laguStatusBadge">
              <i className={`fa-solid ${isTutup ? "fa-lock" : "fa-unlock"}`} />{" "}
              {isTutup ? "Request Ditutup" : "Request Dibuka"}
            </span>
            <span className="sm-stat-pill live">
              <span className="sm-live-dot" /> Jam Istirahat
            </span>
            <span className="sm-stat-pill yellow">
              <i className="fa-solid fa-music" />{" "}
              <b id="laguHeroTotal">{totalServer > 0 ? totalServer : rows.length}</b> Request
            </span>
            <span className="sm-stat-pill mint">
              <i className="fa-solid fa-circle-check" /> <b id="laguHeroDone">{doneCount}</b>{" "}
              Diputar
            </span>
          </div>
        </div>

        <div className="lagu-rules-box">
          <div className="rule-info-head">
            <i className="fa-solid fa-circle-info" /> Aturan Radio
          </div>
          <div className="rule-info-list">
            <div className="rule-info-item">
              <span className="rule-info-ico">
                <i className="fa-solid fa-hand" />
              </span>
              <div>
                <EditableText
                  as="h5"
                  editKey="musik_rule_1_title"
                  fallback="Lagu Harus Sopan"
                />
                <EditableText
                  as="p"
                  editKey="musik_rule_1_desc"
                  fallback="Pastikan lagu yang direquest tidak mengandung kata-kata kasar, unsur seksual, penghinaan, atau konten tidak pantas lainnya yang tidak sesuai dengan lingkungan sekolah."
                />
              </div>
            </div>
            <div className="rule-info-item">
              <span className="rule-info-ico">
                <i className="fa-solid fa-shuffle" />
              </span>
              <div>
                <EditableText
                  as="h5"
                  editKey="musik_rule_2_title"
                  fallback="Pemilihan Lagu"
                />
                <EditableText
                  as="p"
                  editKey="musik_rule_2_desc"
                  fallback="Lagu dipilih acak, yang lagi trend di pilih duluan."
                />
              </div>
            </div>
            <div className="rule-info-item">
              <span className="rule-info-ico">
                <i className="fa-solid fa-hourglass-half" />
              </span>
              <div>
                <EditableText
                  as="h5"
                  editKey="musik_rule_3_title"
                  fallback="Masa Expired"
                />
                <EditableText
                  as="p"
                  editKey="musik_rule_3_desc"
                  fallback="Lagu yang udah tenggelam 3+ hari gabakal di play, karna banyak yang requestnya."
                />
              </div>
            </div>
          </div>

          <div className="lagu-rule-note">
            <div className="rule-note-ico">
              <i className="fa-solid fa-note-sticky" />
            </div>
            <div className="rule-note-body">
              <EditableText
                as="span"
                className="rule-note-tag"
                editKey="musik_rule_note_tag"
                fallback="Catatan"
              />
              <EditableText
                as="p"
                editKey="musik_rule_note"
                fallback="Mohon maaf kalo lagu yang direquest ga selalu bisa diputer, kuota jam istirahat terbatas."
              />
            </div>
          </div>
        </div>

        <div className="sm-cols">
          <div className="sm-form-col">
            <div
              className={`form-card${editingId ? " is-editing" : ""}`}
              id="laguFormCard"
              ref={formCardRef}
            >
              <div className="sm-form-head">
                <span className="sm-form-head-ico">
                  <i className="fa-solid fa-music" />
                </span>
                <div>
                  <div className="sm-form-head-title" id="headFormLagu">
                    {editingId ? "Edit Request Lagu" : "Form Request Lagu"}
                  </div>
                  <span className="sm-form-head-sub" id="laguLimitSub">
                    {limitSubText}
                  </span>
                </div>
              </div>

              <div className="sm-field-grid">
                <div className="field">
                  <label htmlFor="judulLagu">Judul Lagu *</label>
                  <input
                    type="text"
                    id="judulLagu"
                    disabled={isTutup}
                    placeholder={isTutup ? "Ditutup sementara" : "Judul lagu (wajib)"}
                    value={judul}
                    onChange={(e) => setJudul(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="penyanyiLagu">Penyanyi / Band *</label>
                  <input
                    type="text"
                    id="penyanyiLagu"
                    disabled={isTutup}
                    placeholder={isTutup ? "Ditutup sementara" : "Penyanyi / band (wajib)"}
                    value={penyanyi}
                    onChange={(e) => setPenyanyi(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <div className="sm-lbl-row">
                  <label htmlFor="kataLagu">Kata-kata / Titip Salam</label>
                  <span
                    className={`sm-char-cnt${kata.length >= 280 ? " full" : ""}`}
                    id="laguCharCnt"
                  >
                    {kata.length} / 300
                  </span>
                </div>
                <textarea
                  id="kataLagu"
                  disabled={isTutup}
                  placeholder={
                    isTutup
                      ? "Maaf, request lagu sedang ditutup sementara oleh pengurus OSIS."
                      : "Tulis pesan, salam, atau kata-kata buat teman... (opsional)"
                  }
                  maxLength={300}
                  rows={3}
                  value={kata}
                  onChange={(e) => setKata(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="namaPengirim">Nama Pengirim (Opsional)</label>
                <input
                  type="text"
                  id="namaPengirim"
                  disabled={isTutup}
                  placeholder={
                    isTutup ? "Ditutup sementara" : "Nama kamu biar di-announce (opsional)"
                  }
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                />
              </div>

              <div className="form-actions-row">
                <button
                  type="button"
                  className="btn btn-red"
                  id="btnKirimLagu"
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
                      <i className="fa-solid fa-lock" /> Request Lagu Ditutup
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
                      <i className="fa-solid fa-music" /> Kirim Request Lagu
                    </>
                  )}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn btn-white"
                    id="btnBatalEditLagu"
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
                <i className="fa-solid fa-headphones" /> Playlist Request
              </h4>
              <span
                className="pesan-count"
                id="jumLagu"
                title={
                  !hasFilter && totalServer > rows.length
                    ? `Total di server: ${totalServer}. Menampilkan ${rows.length} terbaru.`
                    : undefined
                }
              >
                {hasFilter
                  ? `${filteredRows.length}/${rows.length}`
                  : totalServer > 0
                    ? totalServer
                    : rows.length}
              </span>
            </div>

            <div className="sm-list-tools">
              <div className="sm-search-wrap">
                <i className="fa-solid fa-magnifying-glass sm-search-ico" aria-hidden="true" />
                <input
                  type="text"
                  id="laguSearchQ"
                  className="sm-search-inp"
                  placeholder="Cari judul lagu, penyanyi, atau pengirim..."
                  autoComplete="off"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                />
                {searchQ.trim() && (
                  <button
                    type="button"
                    className="sm-search-clr"
                    id="laguClearQ"
                    title="Hapus pencarian"
                    onClick={() => setSearchQ("")}
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                )}
              </div>
              <div className="sm-filter-pills" id="laguFilterPills">
                <button
                  type="button"
                  className={`sm-pill${filter === "semua" ? " active" : ""}`}
                  onClick={() => setFilter("semua")}
                >
                  Semua
                </button>
                <button
                  type="button"
                  className={`sm-pill${filter === "antrean" ? " active" : ""}`}
                  onClick={() => setFilter("antrean")}
                >
                  Antrean
                </button>
                <button
                  type="button"
                  className={`sm-pill${filter === "selesai" ? " active" : ""}`}
                  onClick={() => setFilter("selesai")}
                >
                  Sudah Diputar
                </button>
              </div>
            </div>

            <div className="pesan-list" id="daftarLagu">
              {listQuery.isLoading && rows.length === 0 ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-spinner fa-spin" /> Memuat playlist...
                </div>
              ) : listQuery.isError && rows.length === 0 ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-triangle-exclamation" /> Gagal memuat playlist. Cek
                  koneksi.
                </div>
              ) : rows.length === 0 ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-headphones" /> Playlist masih kosong. Jadilah request
                  pertama!
                </div>
              ) : filteredRows.length === 0 ? (
                <div className="pesan-empty" style={{ textAlign: "center", padding: "20px 12px" }}>
                  <i className="fa-solid fa-magnifying-glass" /> Tidak ada lagu yang cocok dengan
                  pencarian/filter ini.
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
                    {g.items.map((l) => {
                      const own =
                        l.device_id === deviceId &&
                        new Date(l.created_at).getTime() > Date.now() - 3_600_000;
                      const canKelola = isOsis ? canKelolaOsis : own;
                      const selesai = Boolean(l.selesai);
                      const balasan = String(l.balasan || "").trim();
                      const isReplying = replyOpenId === l.id;

                      return (
                        <div
                          key={l.id}
                          className={`lagu-item${selesai ? " selesai" : ""}`}
                          data-balas-id={l.id}
                        >
                          <div className="lagu-head">
                            <div className="lagu-cover" aria-hidden="true">
                              <div className="lagu-kaset">
                                <i className={`fa-solid ${selesai ? "fa-check" : "fa-music"}`} />
                              </div>
                            </div>
                            <div className="lagu-head-info">
                              <div className="lagu-title-row">
                                <div className="lagu-title">{l.judul}</div>
                                {selesai ? (
                                  <span className="lagu-badge-selesai">
                                    <i className="fa-solid fa-circle-check" /> Selesai
                                  </span>
                                ) : (
                                  <span className="lagu-badge-queue">
                                    <i className="fa-solid fa-clock" /> Antrean
                                  </span>
                                )}
                              </div>
                              <div className="lagu-artis">
                                <i className="fa-solid fa-microphone-lines" />{" "}
                                <span>{l.penyanyi || "-"}</span>
                              </div>
                            </div>
                          </div>

                          {l.pesan ? (
                            <div className="lagu-pesan">
                              <i className="fa-solid fa-quote-left" />
                              <span>{l.pesan}</span>
                            </div>
                          ) : null}

                          {(balasan || isReplying) && (
                            <div className={`pesan-balas${isReplying ? " is-editing" : ""}`}>
                              <div className="pesan-balas-head">
                                <span className="pesan-balas-ico">
                                  <i className="fa-solid fa-reply" />
                                </span>
                                <span className="pesan-balas-tag">OSIS</span>
                                <b>
                                  {l.dibalas_oleh || user?.nama || user?.username || "OSIS"}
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
                                          onClick={() => void handleSimpanBalasan(l, true)}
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
                                        onClick={() => void handleSimpanBalasan(l, false)}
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
                              <span className="sm-meta-user">
                                <i className="fa-solid fa-user" /> {l.nama || "Anonim"}
                              </span>
                              <span className="sm-meta-dot" aria-hidden="true">
                                &middot;
                              </span>
                              <span className="pesan-waktu">
                                <i className="fa-regular fa-calendar" />{" "}
                                {fmtWaktuLagu(l.created_at)}
                              </span>
                            </div>

                            {(canBalasGlobal || canKelola) && (
                              <div className="sm-act-bar">
                                {canBalasGlobal && (
                                  <>
                                    <button
                                      type="button"
                                      className={`sm-act-btn selesai${selesai ? " on" : ""}`}
                                      title={
                                        selesai
                                          ? "Batalkan tanda selesai"
                                          : "Tandai selesai (udah diputar)"
                                      }
                                      onClick={() => void handleTandaiSelesai(l, !selesai)}
                                    >
                                      <i
                                        className={`fa-solid ${selesai ? "fa-rotate-left" : "fa-check"}`}
                                      />
                                      <span>{selesai ? "Batalkan" : "Tandai Selesai"}</span>
                                    </button>
                                    <button
                                      type="button"
                                      className={`sm-act-btn balas${balasan ? " edited" : ""}`}
                                      title={balasan ? "Edit balasan" : "Balas request"}
                                      onClick={() => openReply(l)}
                                    >
                                      <i
                                        className={`fa-solid ${balasan ? "fa-pen-to-square" : "fa-reply"}`}
                                      />
                                      <span>{balasan ? "Edit Balasan" : "Balas"}</span>
                                    </button>
                                  </>
                                )}
                                {canKelola && (
                                  <div className="sm-act-manage">
                                    <button
                                      type="button"
                                      className="sm-act-ico edit"
                                      title={isOsis ? "Edit (OSIS)" : "Edit request-ku"}
                                      onClick={() => mulaiEdit(l)}
                                    >
                                      <i className="fa-solid fa-pen" />
                                    </button>
                                    <button
                                      type="button"
                                      className="sm-act-ico del"
                                      title={isOsis ? "Hapus (OSIS)" : "Hapus request-ku"}
                                      onClick={() => void handleHapus(l)}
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

              {canLoadMore && (
                <div id="muatLaguWrap" style={{ textAlign: "center", padding: "12px 0 4px" }}>
                  <button
                    type="button"
                    className="btn btn-white btn-sm"
                    id="btnMuatLagu"
                    disabled={listQuery.isFetching}
                    onClick={() => setAmbil((prev) => Math.min(200, prev + LANGKAH))}
                  >
                    {listQuery.isFetching ? (
                      <>
                        <i className="fa-solid fa-spinner fa-spin" /> Memuat...
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-angles-down" /> Muat lebih banyak
                        {sisa > 0 ? ` (${sisa} lagi)` : ""}
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
