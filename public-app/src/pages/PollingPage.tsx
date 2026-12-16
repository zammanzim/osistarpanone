import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  cekStatusPolling,
  getPollingHasil,
  getPollingJudul,
  getPollingKandidat,
  getPollingSuaraSaya,
  hapusPollingKandidat,
  resetPollingSuara,
  setPollingStatus,
  tambahPollingKandidat,
  ubahPollingKandidat,
  votePolling,
  type PollingHasilData,
  type PollingKandidatRow,
} from "@/api/standalone";
import { StandaloneTopNav } from "@/components/StandaloneTopNav";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { extDariFile, getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

export default function PollingPage() {
  const queryClient = useQueryClient();
  const { user, isOsis, isBiasa, bisa, logout } = useAuth();
  const bisaKelola = bisa("polling");

  const gateRef = React.useRef<HTMLElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Admin candidate form state
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [nomor, setNomor] = React.useState("1");
  const [order, setOrder] = React.useState("99");
  const [nama, setNama] = React.useState("");
  const [kelas, setKelas] = React.useState("");
  const [visi, setVisi] = React.useState("");
  const [misi, setMisi] = React.useState("");
  const [fotoLama, setFotoLama] = React.useState("");
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [votingId, setVotingId] = React.useState<number | null>(null);

  const kandidatQuery = useQuery<PollingKandidatRow[]>({
    queryKey: ["polling_kandidat"],
    queryFn: getPollingKandidat,
    staleTime: 60_000,
  });

  const hasilQuery = useQuery<PollingHasilData>({
    queryKey: ["polling_hasil"],
    queryFn: getPollingHasil,
    staleTime: 15_000,
  });

  const sayaQuery = useQuery<number | null>({
    queryKey: ["polling_saya", user?.mode || "guest", user?.id || 0],
    queryFn: getPollingSuaraSaya,
    staleTime: 15_000,
  });

  const statusQuery = useQuery<"BUKA" | "TUTUP">({
    queryKey: ["polling_status"],
    queryFn: cekStatusPolling,
    staleTime: 20_000,
  });

  const judulQuery = useQuery<string>({
    queryKey: ["polling_judul"],
    queryFn: getPollingJudul,
    staleTime: 60_000,
  });

  const kandidat = kandidatQuery.data || [];
  const hasil = hasilQuery.data || { perKandidat: {}, total: 0 };
  const saya = sayaQuery.data ?? null;
  const status = statusQuery.data || "BUKA";
  const judul = judulQuery.data || "Polling Wakil Ketua OSIS";
  const tutup = status === "TUTUP";

  // Sync judul dokumen
  React.useEffect(() => {
    document.title = `${judul} - OSIS TARPAN ONE`;
  }, [judul]);

  // Revoke object URL saat diganti / unmount
  React.useEffect(() => {
    return () => {
      if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const refreshLive = React.useCallback(
    async (manual = false) => {
      try {
        await Promise.all([
          queryClient.refetchQueries({ queryKey: ["polling_hasil"] }),
          queryClient.refetchQueries({ queryKey: ["polling_saya"] }),
          queryClient.refetchQueries({ queryKey: ["polling_status"] }),
        ]);
        if (manual) toast.success("Hasil diperbarui.");
      } catch {
        if (manual) toast.error("Gagal muat hasil. Cek koneksi.");
      }
    },
    [queryClient],
  );

  // Auto-refresh tiap 20 detik, pause otomatis saat tab tersembunyi (1:1 polling.js)
  React.useEffect(() => {
    let timer: number | null = null;
    const start = () => {
      if (timer) window.clearInterval(timer);
      timer = window.setInterval(() => {
        if (!document.hidden) void refreshLive(false);
      }, 20_000);
    };
    const onVis = () => {
      if (document.hidden) {
        if (timer) {
          window.clearInterval(timer);
          timer = null;
        }
      } else {
        start();
        void refreshLive(false);
      }
    };
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (timer) window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refreshLive]);

  const suaraKandidat = (id: number) => Number(hasil.perKandidat[String(id)] || 0);

  const saveBack = () => {
    try {
      sessionStorage.setItem("osis_login_back", "/polling");
    } catch {
      // ignore
    }
  };

  const perluLogin = () => {
    toast.error("Masuk dulu yaa sebelum vote.");
    gateRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleVote = async (k: PollingKandidatRow) => {
    if (!user) {
      perluLogin();
      return;
    }
    if (tutup) {
      toast.error("Polling sedang ditutup.");
      return;
    }
    if (saya != null && String(saya) === String(k.id)) {
      toast.info("Ini sudah pilihanmu.");
      return;
    }
    const ganti = saya != null;
    const label = k.nama || "kandidat ini";
    if (!window.confirm(`${ganti ? "Pindah pilihan ke" : "Vote untuk"} ${label}?`)) return;

    setVotingId(k.id);
    try {
      const r = await votePolling(user, k.id);
      queryClient.setQueryData(["polling_saya", user.mode, user.id], k.id);
      toast.success(r === "OK_GANTI" ? "Pilihanmu dipindah. Makasih!" : "Suaramu tercatat. Makasih!");
      void aktivitasCatat("vote_polling", "Polling", label.slice(0, 60), user);
      void refreshLive(false);
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err || "");
      if (m === "ERR_NO_LOGIN") toast.error("Masuk dulu yaa sebelum vote.");
      else if (m === "ERR_CLOSED") {
        toast.error("Polling sudah ditutup.");
        queryClient.setQueryData(["polling_status"], "TUTUP");
      } else if (m === "ERR_VOTED") {
        toast.error("Akunmu sudah dipakai vote dari perangkat lain.");
      } else if (m === "ERR_NOT_FOUND") {
        toast.error("Kandidat tidak ditemukan.");
      } else {
        toast.error("Gagal vote. Cek koneksi lalu coba lagi.");
      }
    } finally {
      setVotingId(null);
    }
  };

  const handleKeluar = () => {
    if (!window.confirm("Yakin mau logout?")) return;
    void logout().then(() => {
      toast.success("Berhasil keluar.");
      void refreshLive(false);
    });
  };

  // ============ ADMIN ACTIONS ============
  const handleSetStatus = async (next: "BUKA" | "TUTUP") => {
    if (!bisaKelola || !user || user.mode !== "osis") return;
    try {
      await setPollingStatus(user.id, next);
      queryClient.setQueryData(["polling_status"], next);
      toast.success(next === "TUTUP" ? "Polling ditutup." : "Polling dibuka.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal ubah status.");
    }
  };

  const handleReset = async () => {
    if (!bisaKelola || !user || user.mode !== "osis") return;
    if (
      !window.confirm(
        "Reset menghapus SEMUA suara (mulai ronde baru). Kandidat tidak ikut terhapus. Lanjut?",
      )
    ) {
      return;
    }
    try {
      await resetPollingSuara(user.id);
      queryClient.setQueryData(["polling_saya", user.mode, user.id], null);
      toast.success("Semua suara dihapus.");
      void refreshLive(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal reset suara.");
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setNomor("1");
    setOrder("99");
    setNama("");
    setKelas("");
    setVisi("");
    setMisi("");
    setFotoLama("");
    setPendingFile(null);
    setPreviewUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startEdit = (k: PollingKandidatRow) => {
    setEditingId(k.id);
    setNomor(String(k.nomor ?? 1));
    setOrder(String(k.display_order ?? 99));
    setNama(k.nama || "");
    setKelas(k.kelas || "");
    setVisi(k.visi || "");
    setMisi(k.misi || "");
    setFotoLama(k.foto || "");
    setPendingFile(null);
    setPreviewUrl(k.foto ? getFoto(k.foto) : "");
    document.getElementById("polAdmin")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onFotoDipilih = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error("File harus berupa gambar.");
      return;
    }
    setPendingFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const handleSimpanKandidat = async () => {
    if (!bisaKelola || !user || user.mode !== "osis") return;
    const nm = nama.trim();
    if (!nm) {
      toast.error("Nama kandidat wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      let fotoPath = fotoLama;
      if (pendingFile) {
        const ext = extDariFile(pendingFile, "jpg");
        const path = `polling/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
        await uploadMediaR2(pendingFile, path);
        if (fotoLama && fotoLama !== path) {
          void hapusMediaR2(fotoLama).catch(() => {});
        }
        fotoPath = path;
      }

      const payload = {
        nomor: Math.max(1, Number.parseInt(nomor, 10) || 1),
        order: Math.max(1, Number.parseInt(order, 10) || 99),
        nama: nm,
        kelas: kelas.trim(),
        foto: fotoPath,
        visi: visi.trim(),
        misi: misi.trim(),
      };

      if (editingId) {
        await ubahPollingKandidat(user.id, editingId, payload);
        toast.success("Kandidat diperbarui.");
      } else {
        await tambahPollingKandidat(user.id, payload);
        toast.success("Kandidat ditambahkan.");
      }

      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["polling_kandidat"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan kandidat.");
    } finally {
      setSaving(false);
    }
  };

  const handleHapusKandidat = async (k: PollingKandidatRow) => {
    if (!bisaKelola || !user || user.mode !== "osis") return;
    if (!window.confirm(`Hapus kandidat "${k.nama || "ini"}"? Semua suaranya ikut terhapus.`)) {
      return;
    }
    try {
      await hapusPollingKandidat(user.id, k.id);
      if (k.foto) void hapusMediaR2(k.foto).catch(() => {});
      if (editingId === k.id) resetForm();
      toast.success("Kandidat dihapus.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["polling_kandidat"] }),
        queryClient.invalidateQueries({ queryKey: ["polling_hasil"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus kandidat.");
    }
  };

  const sortedHasil = React.useMemo(
    () =>
      [...kandidat].sort(
        (a, b) =>
          Number(hasil.perKandidat[String(b.id)] || 0) -
          Number(hasil.perKandidat[String(a.id)] || 0),
      ),
    [kandidat, hasil.perKandidat],
  );

  const userPeran = isBiasa ? "Akun Biasa" : isOsis ? user?.jabatan || "Anggota OSIS" : "Tamu";

  return (
    <>
      <StandaloneTopNav
        extraBefore={
          <span
            className="status-badge"
            id="polStatusBadge"
            style={{
              fontSize: "0.64rem",
              fontWeight: 900,
              textTransform: "uppercase",
              padding: "6px 12px",
              borderRadius: 999,
              border: "2px solid var(--bd)",
              background: tutup ? "#ffe1e4" : "#d6f5d6",
              color: tutup ? "#a31220" : "#146314",
            }}
          >
            {tutup ? "Ditutup" : "Dibuka"}
          </span>
        }
      />

      <main className="pol-wrap">
        <section className="pol-card accent-top pol-hero">
          <div className="sec-tag">Pemilihan</div>
          <h1 id="polJudul">{judul}</h1>
          <p className="pol-desc">
            Satu perangkat = satu suara, wajib masuk (akun biasa / OSIS). Boleh pindah pilihan kapan
            saja selagi polling dibuka. Hasil tampil live.
          </p>
          <div className="pol-meta">
            <span className="chip">
              <b id="polTotal">{hasil.total || 0}</b>&nbsp;Suara masuk
            </span>
            <span className="chip">
              <b id="polCount">{kandidat.length}</b>&nbsp;Kandidat
            </span>
            {saya != null && (
              <span className="chip" id="polSayaChip">
                <i className="fa-solid fa-check" />
                &nbsp;Kamu sudah vote
              </span>
            )}
            <button
              type="button"
              className="btn btn-white btn-sm"
              onClick={() => void refreshLive(true)}
            >
              <i className={`fa-solid fa-rotate${hasilQuery.isFetching ? " fa-spin" : ""}`} /> Refresh
            </button>
          </div>
          {tutup && (
            <div className="pol-closed" id="polClosedBanner">
              <i className="fa-solid fa-lock" /> Polling sedang ditutup oleh pengurus OSIS. Hasil
              tetap bisa dilihat.
            </div>
          )}
        </section>

        {/* AUTH GATE */}
        <section className="pol-card" id="polGateCard" ref={gateRef}>
          <div className="form-head" id="polGateTitle">
            {user ? "Kamu sudah masuk" : "Masuk dulu untuk vote"}
          </div>
          <div id="polGateBody">
            {!user ? (
              <>
                <p className="pol-desc" style={{ margin: "0 0 4px" }}>
                  Satu akun = satu suara. Masuk pakai akun OSIS atau akun biasa.
                </p>
                <div className="pol-gate-row">
                  <Link className="btn btn-red" to="/login" onClick={saveBack}>
                    <i className="fa-solid fa-right-to-bracket" /> Masuk
                  </Link>
                </div>
                <Link className="login-back login-center" to="/login#daftar" onClick={saveBack}>
                  <i className="fa-solid fa-user-plus" /> Belum punya akun? Daftar dulu sini
                </Link>
              </>
            ) : (
              <div className="pol-login-info">
                <i className="fa-solid fa-circle-check" style={{ color: "#146314" }} />
                <span>
                  Vote sebagai <b>{user.nama || user.username || "-"}</b> ({userPeran})
                </span>
                <button type="button" className="btn btn-white btn-sm" onClick={handleKeluar}>
                  <i className="fa-solid fa-arrow-right-from-bracket" /> Keluar
                </button>
              </div>
            )}
          </div>
        </section>

        {/* GRID KANDIDAT */}
        <div className="pol-grid" id="polGrid">
          {kandidatQuery.isLoading ? (
            <div className="pol-card">
              <div className="loading-block">
                <div className="spinner" />
                Memuat kandidat...
              </div>
            </div>
          ) : kandidat.length === 0 ? (
            <div className="pol-card">
              <div className="pesan-empty">
                <i className="fa-solid fa-users" /> Belum ada kandidat.{" "}
                {bisaKelola
                  ? "Tambahkan kandidat pertama di panel kelola bawah."
                  : "Tunggu info dari pengurus OSIS."}
              </div>
            </div>
          ) : (
            kandidat.map((k) => {
              const jml = suaraKandidat(k.id);
              const pct = hasil.total > 0 ? Math.round((jml / hasil.total) * 100) : 0;
              const mine = saya != null && String(saya) === String(k.id);
              const busy = votingId === k.id;
              return (
                <article key={k.id} className={`pol-kartu${mine ? " pilihan" : ""}`}>
                  <span className="pol-nomor">{k.nomor || "?"}</span>
                  {k.foto ? (
                    <span className="media-muat sudah-muat" style={{ display: "block" }}>
                      <img
                        className="pol-foto"
                        src={getFoto(k.foto)}
                        alt={`Foto ${k.nama || ""}`}
                        loading="lazy"
                      />
                    </span>
                  ) : (
                    <div className="pol-foto-ph">{k.nomor || "?"}</div>
                  )}
                  <div className="pol-body">
                    {mine && (
                      <span className="pol-badge-pilih">
                        <i className="fa-solid fa-check" /> Pilihanmu
                      </span>
                    )}
                    <div className="pol-nama">{k.nama || "Tanpa Nama"}</div>
                    {k.kelas && (
                      <div className="pol-kelas">
                        <i className="fa-solid fa-graduation-cap" /> {k.kelas}
                      </div>
                    )}
                    {(k.visi || k.misi) && (
                      <details className="pol-visi">
                        <summary>
                          <i className="fa-solid fa-bullseye" /> Visi &amp; Misi
                        </summary>
                        <div style={{ marginTop: 6 }}>
                          <b>Visi:</b>
                          <br />
                          {k.visi || "-"}
                          <br />
                          <br />
                          <b>Misi:</b>
                          <br />
                          {k.misi || "-"}
                        </div>
                      </details>
                    )}
                    <div className="pol-bar">
                      <span style={{ width: `${pct}%` }} />
                    </div>
                    <div className="pol-vote-row">
                      {!user ? (
                        <button type="button" className="btn btn-white" onClick={perluLogin}>
                          <i className="fa-solid fa-lock" /> Masuk untuk vote
                        </button>
                      ) : tutup ? (
                        <button type="button" className="btn btn-white" disabled>
                          <i className="fa-solid fa-lock" /> Ditutup
                        </button>
                      ) : mine ? (
                        <button type="button" className="btn btn-white" disabled>
                          <i className="fa-solid fa-check" /> Pilihanmu
                        </button>
                      ) : saya != null ? (
                        <button
                          type="button"
                          className="btn btn-red"
                          disabled={busy}
                          onClick={() => void handleVote(k)}
                        >
                          <i className="fa-solid fa-repeat" /> {busy ? "..." : "Pindah ke sini"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-red"
                          disabled={busy}
                          onClick={() => void handleVote(k)}
                        >
                          <i className="fa-solid fa-check-to-slot" /> {busy ? "..." : "Vote"}
                        </button>
                      )}
                      <span className="pol-suara">
                        {jml} suara ({pct}%)
                      </span>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* HASIL LIVE */}
        <section className="pol-card" id="polHasilCard">
          <div className="form-head">Hasil Sementara (Live)</div>
          <div id="polHasil">
            {sortedHasil.length === 0 ? (
              <div className="pesan-empty">
                <i className="fa-solid fa-chart-simple" /> Belum ada kandidat.
              </div>
            ) : (
              <>
                {sortedHasil.map((k) => {
                  const jml = suaraKandidat(k.id);
                  const pct = hasil.total > 0 ? Math.round((jml / hasil.total) * 100) : 0;
                  const mine = saya != null && String(saya) === String(k.id);
                  return (
                    <div key={k.id} className="pol-hasil-row">
                      <div className="pol-hasil-top">
                        <span>
                          {k.nomor || "?"}. {k.nama || "-"}{" "}
                          {mine && <i className="fa-solid fa-check" style={{ color: "var(--red)" }} />}
                        </span>
                        <span className="pct">
                          {pct}% &middot; {jml}
                        </span>
                      </div>
                      <div className="pol-bar">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                {hasil.total === 0 && (
                  <div className="pesan-empty">
                    <i className="fa-solid fa-inbox" /> Belum ada suara masuk.
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* PANEL ADMIN (hak "polling") */}
        {bisaKelola && (
          <section className="pol-card pol-admin" id="polAdmin">
            <div className="form-head">Kelola Polling (OSIS)</div>
            <div className="admin-row pol-admin-row">
              <span style={{ fontSize: "0.78rem", fontWeight: 800 }}>Status:</span>
              <span className="pol-seg">
                <button
                  type="button"
                  className={!tutup ? "on buka" : ""}
                  onClick={() => void handleSetStatus("BUKA")}
                >
                  BUKA
                </button>
                <button
                  type="button"
                  className={tutup ? "on tutup" : ""}
                  onClick={() => void handleSetStatus("TUTUP")}
                >
                  TUTUP
                </button>
              </span>
              <button type="button" className="btn btn-white btn-sm" onClick={() => void handleReset()}>
                <i className="fa-solid fa-trash-can" /> Reset suara
              </button>
            </div>

            <div className="pol-form-grid">
              <div>
                <label className="lbl" htmlFor="polNomor">
                  Nomor urut
                </label>
                <input
                  type="number"
                  id="polNomor"
                  className="admin-input"
                  min={1}
                  max={99}
                  value={nomor}
                  onChange={(e) => setNomor(e.target.value)}
                />
              </div>
              <div>
                <label className="lbl" htmlFor="polOrder">
                  Urutan tampil
                </label>
                <input
                  type="number"
                  id="polOrder"
                  className="admin-input"
                  min={1}
                  max={999}
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                />
              </div>
              <div className="full">
                <label className="lbl" htmlFor="polNama">
                  Nama kandidat
                </label>
                <input
                  type="text"
                  id="polNama"
                  className="admin-input"
                  placeholder="Nama lengkap"
                  maxLength={80}
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                />
              </div>
              <div className="full">
                <label className="lbl" htmlFor="polKelas">
                  Kelas
                </label>
                <input
                  type="text"
                  id="polKelas"
                  className="admin-input"
                  placeholder="Contoh: XI RPL 1"
                  maxLength={40}
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                />
              </div>
              <div className="full">
                <label className="lbl">Foto</label>
                <button
                  type="button"
                  className="btn btn-white btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <i className="fa-solid fa-image" /> Pilih foto
                </button>
                {previewUrl && (
                  <img src={previewUrl} className="pol-foto-prev" alt="Preview foto kandidat" />
                )}
              </div>
              <div className="full">
                <label className="lbl" htmlFor="polVisi">
                  Visi
                </label>
                <textarea
                  id="polVisi"
                  className="admin-input"
                  rows={2}
                  placeholder="Visi kandidat"
                  maxLength={1000}
                  value={visi}
                  onChange={(e) => setVisi(e.target.value)}
                />
              </div>
              <div className="full">
                <label className="lbl" htmlFor="polMisi">
                  Misi
                </label>
                <textarea
                  id="polMisi"
                  className="admin-input"
                  rows={3}
                  placeholder="Misi kandidat"
                  maxLength={2000}
                  value={misi}
                  onChange={(e) => setMisi(e.target.value)}
                />
              </div>
            </div>

            <div className="admin-row pol-admin-row">
              <button
                type="button"
                className="btn btn-red"
                disabled={saving}
                onClick={() => void handleSimpanKandidat()}
              >
                <i className={`fa-solid ${editingId ? "fa-floppy-disk" : "fa-plus"}`} />{" "}
                {saving ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Simpan kandidat"}
              </button>
              {editingId != null && (
                <button type="button" className="btn btn-white" onClick={resetForm}>
                  <i className="fa-solid fa-xmark" /> Batal
                </button>
              )}
            </div>

            <div className="pol-kelola" id="polKelola">
              {kandidat.length === 0 ? (
                <div className="pesan-empty">Belum ada kandidat.</div>
              ) : (
                kandidat.map((k) => (
                  <div key={k.id} className="pol-kelola-item">
                    {k.foto && <img src={getFoto(k.foto)} alt="" />}
                    <span className="nm">
                      {k.nomor || "?"}. {k.nama || "-"} &middot; {suaraKandidat(k.id)} suara
                      {String(k.pengunggah || "").trim()
                        ? ` · oleh ${String(k.pengunggah).trim()}`
                        : ""}
                    </span>
                    <button type="button" title="Edit kandidat" onClick={() => startEdit(k)}>
                      <i className="fa-solid fa-pen" />
                    </button>
                    <button
                      type="button"
                      title="Hapus kandidat"
                      onClick={() => void handleHapusKandidat(k)}
                    >
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        <Link className="login-back login-center" to="/">
          <i className="fa-solid fa-house" /> Kembali ke beranda
        </Link>
      </main>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={onFotoDipilih}
      />
    </>
  );
}
