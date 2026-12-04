// =========================================================================
// ABSENSI QR V2 — modul terpadu untuk osis/absensi, osis/absensi-kegiatan & osis/absensi-panitia.
//
// 2 Mode QR Dinamis (rotasi otomatis tiap 20 detik, anti-screenshot):
//   - Mode 1 (Operator -> User): Operator tampilkan QR sesi, user scan via kamera.
//   - Mode 2 (User -> Operator): User tampilkan Kartu QR pribadi, operator scan.
//
// Alur Draft -> Auto-Publish:
//   - Semua hasil scan masuk ke Draft Sesi dulu (bukan langsung ke list absen).
//   - Saat jam publish tiba (atau klik Publish Sekarang), draft otomatis masuk
//     ke osis_absensi (rutin) / osis_absensi_kegiatan (kegiatan) / osis_absensi_panitia (panitia) + opsi Auto-Alpha.
// =========================================================================

const AbsensiQr = {
    target: "rutin", // 'rutin' | 'kegiatan' | 'panitia'
    sesiList: [],
    isOperator: false,
    belumMigrasi: false,
    open: false,
    tab: "scan", // 'kelola' | 'scan' | 'kartu'
    opMode: "tampil", // 'tampil' (Mode 1) | 'scan' (Mode 2)
    sesiAktifId: null, // null = tampilan daftar & form buat sesi
    bigQr: false,
    manualOpen: false,
    manualQ: "",
    editJadwalOpen: false,

    // Sinkron jam server agar countdown tidak meleset jika jam HP salah
    _clockOffsetMs: 0,
    _tickTimer: null,
    _pollTimer: null,
    _loading: false,
    _autoPubBusy: false,
    _saving: false,

    // Token dinamis 20 detik (Mode 1 sesi & Mode 2 kartu)
    sesiToken: null, // { sesiId, token, slot }
    kartuToken: null, // { token, slot, nama, kelas, tahun, di_roster }
    _tokenBusy: false,

    // Kamera & scanner
    cam: {
        active: false,
        role: "", // 'scan_user' | 'scan_op'
        facing: "environment",
        stream: null,
        timer: null,
        detector: null,
        canvas: null,
        ctx: null,
        busy: false,
        cooldownUntil: 0,
        lastCode: "",
        lastCodeAt: 0,
    },
    lastFeedbackUser: null, // { kind: 'ok'|'info'|'err', title, desc }
    lastFeedbackOp: null,

    // ============ INISIALISASI ============
    init() {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;

        const banner = document.getElementById("qrDraftBanner");
        if (banner && banner.dataset.qrTarget) {
            const t = banner.dataset.qrTarget;
            AbsensiQr.target = t === "panitia" ? "panitia" : (t === "kegiatan" ? "kegiatan" : "rutin");
        } else if (typeof AbsensiPanitia !== "undefined") {
            AbsensiQr.target = "panitia";
        } else {
            AbsensiQr.target = "rutin";
        }

        AbsensiQr.pasangModal();
        AbsensiQr.pasangEvent();
        AbsensiQr.mulaiTick();

        // Tampilkan tombol Absen QR untuk semua pengurus OSIS login
        const btn = document.getElementById("btnAbsenQr");
        if (btn) btn.style.display = "";

        // Muat sesi draft aktif untuk banner halaman utama
        AbsensiQr.muat(true);
    },

    // Dipanggil modul induk ketika konteks (acara aktif / tahun fokus) berubah
    onContextChange() {
        AbsensiQr.muat(true);
    },

    // ============ UTIL ============
    esc(s) {
        if (typeof escapeHtml === "function") return escapeHtml(s);
        return String(s ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    },

    norm(s) {
        return String(s || "").trim().toLowerCase();
    },

    nowMs() {
        return Date.now() + AbsensiQr._clockOffsetMs;
    },

    syncClock(serverIso) {
        if (!serverIso) return;
        const ms = new Date(serverIso).getTime();
        if (Number.isFinite(ms)) {
            AbsensiQr._clockOffsetMs = ms - Date.now();
        }
    },

    hariIni() {
        const d = new Date(AbsensiQr.nowMs());
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },

    toLocalDateTimeVal(dateObj) {
        const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
        const pad = (n) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    },

    fmtJam(iso) {
        if (!iso) return "-";
        const d = new Date(iso);
        if (isNaN(d)) return "-";
        return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    },

    fmtTanggalPendek(t) {
        if (!t) return "-";
        const d = new Date(String(t).length <= 10 ? t + "T00:00:00" : t);
        if (isNaN(d)) return String(t);
        return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
    },

    fmtCountdown(targetIso) {
        if (!targetIso) return "-";
        const diff = Math.max(0, Math.floor((new Date(targetIso).getTime() - AbsensiQr.nowMs()) / 1000));
        if (diff <= 0) return "00:00";
        const j = Math.floor(diff / 3600);
        const m = Math.floor((diff % 3600) / 60);
        const d = diff % 60;
        const pad = (n) => String(n).padStart(2, "0");
        return j > 0 ? `${j}:${pad(m)}:${pad(d)}` : `${pad(m)}:${pad(d)}`;
    },

    inisial(nama) {
        const p = String(nama || "").trim().split(/\s+/).filter(Boolean);
        if (!p.length) return "?";
        if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
        return (p[0][0] + p[p.length - 1][0]).toUpperCase();
    },

    bolehKelola() {
        return !!(typeof OsisAuth !== "undefined" && OsisAuth.bisa && OsisAuth.bisa("absensi"));
    },

    ctxInfo() {
        if (AbsensiQr.target === "panitia" && typeof AbsensiPanitia !== "undefined") {
            const acara = (AbsensiPanitia.acaraList || []).find(
                (a) => Number(a.id) === Number(AbsensiPanitia.acaraAktifId)
            ) || null;
            return {
                target: "panitia",
                label: acara ? acara.nama_acara : "Absen Panitia",
                acara,
                acaraId: acara ? Number(acara.id) : null,
                angkatanId: acara?.angkatan_id || (typeof DbScope !== "undefined" ? DbScope.angkatanId() : null),
                tahunRoster: null,
                tanggalDefault: acara?.tanggal || AbsensiQr.hariIni(),
                kegiatanDefault: acara?.nama_acara || "",
                roster: acara
                    ? AbsensiPanitia.panitiaByAcara(acara.id).map((p) => ({
                          nama: p.nama,
                          tahun: p.tahun ?? null,
                          panitia_id: p.id,
                          info: p.sie || "",
                      }))
                    : [],
            };
        }

        const thFokus = typeof Absensi !== "undefined" ? Absensi.langsung?.tahunFokus ?? null : null;
        const tglDef =
            (typeof Absensi !== "undefined" && Absensi.filter?.tanggal) || AbsensiQr.hariIni();
        const angId =
            (typeof Absensi !== "undefined" && Absensi.angkatanIdUntukFokus && Absensi.angkatanIdUntukFokus()) ||
            (typeof DbScope !== "undefined" ? DbScope.angkatanId() : null);
        const roster =
            typeof Absensi !== "undefined" && Absensi.rosterFokus
                ? Absensi.rosterFokus().map((r) => ({
                      nama: typeof r === "object" ? r.nama : r,
                      tahun: typeof r === "object" ? r.tahun ?? null : null,
                      panitia_id: null,
                      info: typeof r === "object" && r.tahun ? String(r.tahun) : "",
                  }))
                : [];
        const isKeg = AbsensiQr.target === "kegiatan";
        const baseLbl = isKeg ? "Absensi Kegiatan" : "Absensi Rutin";
        return {
            target: isKeg ? "kegiatan" : "rutin",
            label: thFokus ? `${baseLbl} · Periode ${thFokus}` : (isKeg ? "Absensi Kegiatan Pengurus" : "Absensi Pengurus Rutin"),
            acara: null,
            acaraId: null,
            angkatanId: angId,
            tahunRoster: thFokus,
            tanggalDefault: tglDef,
            kegiatanDefault: "",
            roster,
        };
    },

    notifyPublished() {
        try {
            if (AbsensiQr.target === "panitia" && typeof AbsensiPanitia !== "undefined") {
                AbsensiPanitia.segarkan(false);
            } else if (typeof Absensi !== "undefined" && Absensi.segarkan) {
                Absensi.segarkan();
            }
        } catch (e) {
            console.error(e);
        }
    },

    pesan(kode, extra = {}) {
        const m = {
            ERR_NO_AUTH: "Sesi login tidak valid. Coba muat ulang.",
            ERR_NO_LOGIN: "Kamu harus login akun OSIS dulu.",
            ERR_NO_AKSES: "Kamu tidak punya hak akses kelola absensi.",
            ERR_BUKAN_OSIS: "Absen QR khusus pengurus OSIS.",
            ERR_TOKEN: "QR tidak dikenali atau tidak valid.",
            ERR_KEDALUWARSA: "QR sudah kedaluwarsa (>20 dtk). Scan QR terbaru yang sedang tampil.",
            ERR_SESI: "Sesi QR tidak ditemukan.",
            ERR_SESI_TUTUP: "Sesi QR ini sudah ditutup atau sudah dipublish.",
            ERR_SESI_PUBLISHED: "Sesi QR sudah masuk ke list absen hari itu.",
            ERR_BUKAN_QR_SESI: "Itu Kartu QR pribadi, bukan QR sesi operator.",
            ERR_BUKAN_KARTU: "Itu QR sesi operator, bukan Kartu QR pribadi pengurus.",
            ERR_BUKAN_PANITIA: extra.nama
                ? `${extra.nama} tidak terdaftar sebagai panitia di acara ini.`
                : "Kamu tidak terdaftar sebagai panitia di acara ini.",
            ERR_BEDA_ANGKATAN: "Akun berbeda angkatan dengan sesi absen QR ini.",
            ERR_BEDA_PERIODE: extra.tahun_sesi
                ? `Sesi ini khusus roster periode ${extra.tahun_sesi}.`
                : "Berbeda periode roster dengan sesi QR ini.",
            ERR_BENTROK_DRAFT: `Sudah tercatat ${extra.draft_status || "izin/sakit"} di draft sesi ini.`,
            ERR_WAKTU_LEWAT: "Waktu publish minimal 1 menit dari sekarang.",
            ERR_WAKTU_LAMA: "Waktu publish maksimal 48 jam dari sekarang.",
            ERR_NO_TANGGAL: "Tanggal kegiatan wajib diisi.",
            ERR_NO_ACARA: "Pilih acara kepanitiaan dulu sebelum membuat sesi QR.",
            ERR_ACARA_NOT_FOUND: "Acara panitia tidak ditemukan.",
            ERR_NO_NAMA: "Nama akun tidak terbaca.",
            ERR_BELUM_MIGRASI: "Migrasi SQL Absen QR v2 belum dijalankan di Supabase.",
        };
        return m[String(kode)] || String(kode || "Gagal memproses.");
    },

    beep(ok = true) {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            const ctx = new Ctx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = ok ? "sine" : "sawtooth";
            osc.frequency.setValueAtTime(ok ? 880 : 240, ctx.currentTime);
            if (ok) osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.09);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.17);
            setTimeout(() => { try { ctx.close(); } catch {} }, 260);
        } catch {}
    },

    // ============ MOUNT MODAL ============
    pasangModal() {
        if (document.getElementById("absenQrModal")) return;
        const wrap = document.createElement("div");
        wrap.id = "absenQrModal";
        wrap.className = "qr-modal";
        wrap.innerHTML = `
            <div class="qr-modal-box">
                <div class="qr-modal-head">
                    <div class="qr-modal-title-wrap">
                        <div class="qr-modal-title-ico"><i class="fa-solid fa-qrcode"></i></div>
                        <div style="min-width:0">
                            <div class="qr-modal-title">Absen QR</div>
                            <div class="qr-modal-sub" id="qrModalSub">-</div>
                        </div>
                    </div>
                    <button type="button" class="icon-btn" id="qrBtnClose" title="Tutup" style="width:34px;height:34px;flex-shrink:0">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div class="qr-top-tabs" id="qrTopTabs"></div>
                <div id="qrModalBody"></div>
            </div>
        `;
        document.body.appendChild(wrap);
    },

    pasangEvent() {
        document.getElementById("btnAbsenQr")?.addEventListener("click", () => {
            const defTab = AbsensiQr.bolehKelola() ? "kelola" : "scan";
            AbsensiQr.buka({ tab: defTab });
        });

        // Delegasi tombol pada banner live draft di halaman utama
        document.getElementById("qrDraftBanner")?.addEventListener("click", (e) => {
            const scanBtn = e.target.closest("[data-qr-open-scan]");
            if (scanBtn) { AbsensiQr.buka({ tab: "scan" }); return; }
            const kartuBtn = e.target.closest("[data-qr-open-kartu]");
            if (kartuBtn) { AbsensiQr.buka({ tab: "kartu" }); return; }
            const kelBtn = e.target.closest("[data-qr-open-sesi]");
            if (kelBtn) {
                AbsensiQr.buka({ tab: "kelola", sesiId: Number(kelBtn.dataset.qrOpenSesi || 0) });
                return;
            }
            const pubBtn = e.target.closest("[data-qr-pub-now]");
            if (pubBtn) {
                AbsensiQr.publishSekarang(Number(pubBtn.dataset.qrPubNow || 0));
            }
        });

        const modal = document.getElementById("absenQrModal");
        modal?.addEventListener("click", (e) => {
            if (e.target.id === "absenQrModal") { AbsensiQr.tutup(); return; }
            if (e.target.closest("#qrBtnClose")) { AbsensiQr.tutup(); return; }

            const topTab = e.target.closest("[data-qr-tab]");
            if (topTab) { AbsensiQr.setTab(topTab.dataset.qrTab); return; }

            const opMode = e.target.closest("[data-qr-opmode]");
            if (opMode) { AbsensiQr.setOpMode(opMode.dataset.qrOpmode); return; }

            const openSesi = e.target.closest("[data-qr-pick-sesi]");
            if (openSesi) {
                AbsensiQr.sesiAktifId = Number(openSesi.dataset.qrPickSesi || 0);
                AbsensiQr.opMode = "tampil";
                AbsensiQr.sesiToken = null;
                AbsensiQr.manualOpen = false;
                AbsensiQr.editJadwalOpen = false;
                AbsensiQr.renderModal();
                return;
            }

            if (e.target.closest("[data-qr-back-list]")) {
                AbsensiQr.kameraStop();
                AbsensiQr.sesiAktifId = null;
                AbsensiQr.bigQr = false;
                AbsensiQr.manualOpen = false;
                AbsensiQr.editJadwalOpen = false;
                document.getElementById("absenQrModal")?.classList.remove("is-big");
                AbsensiQr.renderModal();
                return;
            }

            const preset = e.target.closest("[data-qr-preset]");
            if (preset) {
                const mnt = Number(preset.dataset.qrPreset || 30);
                const inpId = preset.dataset.qrTargetInp || "qrInpPublish";
                const inp = document.getElementById(inpId);
                if (inp) inp.value = AbsensiQr.toLocalDateTimeVal(new Date(AbsensiQr.nowMs() + mnt * 60000));
                modal.querySelectorAll(`[data-qr-target-inp="${inpId}"], [data-qr-preset]`).forEach((b) => {
                    if ((b.dataset.qrTargetInp || "qrInpPublish") === inpId) {
                        b.classList.toggle("on", b === preset);
                    }
                });
                return;
            }

            if (e.target.closest("#qrBtnBuatSesi")) { AbsensiQr.buatSesi(); return; }
            if (e.target.closest("#qrBtnBigQr")) {
                AbsensiQr.bigQr = !AbsensiQr.bigQr;
                document.getElementById("absenQrModal")?.classList.toggle("is-big", AbsensiQr.bigQr);
                const b = document.getElementById("qrBtnBigQr");
                if (b) {
                    b.innerHTML = AbsensiQr.bigQr
                        ? '<i class="fa-solid fa-compress"></i> Ukuran Normal'
                        : '<i class="fa-solid fa-expand"></i> Perbesar QR';
                }
                AbsensiQr.gambarQrSesi();
                return;
            }

            if (e.target.closest("#qrBtnCamStart")) {
                const role = e.target.closest("#qrBtnCamStart").dataset.camRole || "scan_user";
                AbsensiQr.kameraMulai(role);
                return;
            }
            if (e.target.closest("#qrBtnCamStop")) { AbsensiQr.kameraStop(); return; }
            if (e.target.closest("#qrBtnCamFlip")) { AbsensiQr.kameraBalik(); return; }

            if (e.target.closest("#qrBtnToggleManual")) {
                AbsensiQr.manualOpen = !AbsensiQr.manualOpen;
                AbsensiQr.manualQ = "";
                AbsensiQr.renderDraftSection();
                return;
            }
            const pickManual = e.target.closest("[data-qr-add-nama]");
            if (pickManual) {
                AbsensiQr.tambahManual(
                    decodeURIComponent(pickManual.dataset.qrAddNama || ""),
                    pickManual.dataset.qrAddPid ? Number(pickManual.dataset.qrAddPid) : null,
                    pickManual.dataset.qrAddTh ? Number(pickManual.dataset.qrAddTh) : null
                );
                return;
            }
            const cycBtn = e.target.closest("[data-qr-cycle-draft]");
            if (cycBtn) {
                AbsensiQr.ubahStatusDraft(Number(cycBtn.dataset.qrCycleDraft || 0));
                return;
            }
            const delDraft = e.target.closest("[data-qr-del-draft]");
            if (delDraft) {
                AbsensiQr.hapusDraft(Number(delDraft.dataset.qrDelDraft || 0));
                return;
            }

            if (e.target.closest("#qrBtnToggleJadwal")) {
                AbsensiQr.editJadwalOpen = !AbsensiQr.editJadwalOpen;
                AbsensiQr.renderJadwalSection();
                return;
            }
            if (e.target.closest("#qrBtnSimpanJadwal")) { AbsensiQr.simpanJadwal(); return; }
            if (e.target.closest("#qrBtnPublishNow")) { AbsensiQr.publishSekarang(AbsensiQr.sesiAktifId); return; }
            if (e.target.closest("#qrBtnBatalDraft")) { AbsensiQr.batalkanDraft(AbsensiQr.sesiAktifId); return; }
        });

        modal?.addEventListener("input", (e) => {
            if (e.target.id === "qrManualSearch") {
                AbsensiQr.manualQ = e.target.value || "";
                AbsensiQr.renderManualPicker();
            }
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && AbsensiQr.open) AbsensiQr.tutup();
        });
        document.addEventListener("visibilitychange", () => {
            if (document.hidden && AbsensiQr.cam.active) AbsensiQr.kameraStop();
        });
        window.addEventListener("pagehide", () => {
            if (AbsensiQr.cam.active) AbsensiQr.kameraStop();
        });
    },

    // ============ BUKA / TUTUP MODAL ============
    async buka(opts = {}) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!navigator.onLine) {
            showToast("Absen QR butuh koneksi internet.", "error");
            return;
        }

        const isOp = AbsensiQr.bolehKelola();
        AbsensiQr.isOperator = isOp;
        let tab = opts.tab || (isOp ? "kelola" : "scan");
        if (tab === "kelola" && !isOp) tab = "scan";
        AbsensiQr.tab = tab;
        AbsensiQr.bigQr = false;
        AbsensiQr.manualOpen = false;
        AbsensiQr.editJadwalOpen = false;
        AbsensiQr.lastFeedbackUser = null;
        AbsensiQr.lastFeedbackOp = null;

        if (opts.sesiId) {
            AbsensiQr.sesiAktifId = Number(opts.sesiId);
            AbsensiQr.opMode = "tampil";
        } else {
            const drafts = AbsensiQr.draftAktifList();
            AbsensiQr.sesiAktifId = drafts.length === 1 ? drafts[0].id : null;
        }

        const modal = document.getElementById("absenQrModal");
        if (modal) {
            modal.classList.remove("is-big");
            modal.classList.add("open");
        }
        AbsensiQr.open = true;
        document.body.style.overflow = "hidden";

        AbsensiQr.renderModal();
        AbsensiQr.mulaiPolling();
        await AbsensiQr.muat(false);
    },

    tutup() {
        AbsensiQr.kameraStop();
        AbsensiQr.stopPolling();
        AbsensiQr.open = false;
        AbsensiQr.bigQr = false;
        const modal = document.getElementById("absenQrModal");
        if (modal) {
            modal.classList.remove("open", "is-big");
        }
        const adaLain = [
            "absensiForm", "absenLangsung", "absensiSettingModal",
            "apAcaraForm", "apAlasanModal",
        ].some((id) => document.getElementById(id)?.classList.contains("open"));
        if (!adaLain) document.body.style.overflow = "";
    },

    setTab(t) {
        const isOp = AbsensiQr.bolehKelola();
        if (t === "kelola" && !isOp) return;
        if (AbsensiQr.tab === t) return;
        AbsensiQr.kameraStop();
        AbsensiQr.bigQr = false;
        document.getElementById("absenQrModal")?.classList.remove("is-big");
        AbsensiQr.tab = t;
        AbsensiQr.lastFeedbackUser = null;
        AbsensiQr.lastFeedbackOp = null;
        AbsensiQr.renderModal();
    },

    setOpMode(m) {
        const next = m === "scan" ? "scan" : "tampil";
        if (AbsensiQr.opMode === next) return;
        AbsensiQr.kameraStop();
        AbsensiQr.bigQr = false;
        document.getElementById("absenQrModal")?.classList.remove("is-big");
        AbsensiQr.opMode = next;
        AbsensiQr.lastFeedbackOp = null;
        AbsensiQr.renderModal();
    },

    // ============ MUAT DATA SESI & AUTO-PUBLISH ============
    draftAktifList() {
        return (AbsensiQr.sesiList || []).filter((s) => s.status === "draft");
    },

    sesiAktif() {
        if (!AbsensiQr.sesiAktifId) return null;
        return (AbsensiQr.sesiList || []).find(
            (s) => Number(s.id) === Number(AbsensiQr.sesiAktifId) && s.status === "draft"
        ) || null;
    },

    async muat(silent = true) {
        if (AbsensiQr._loading) return;
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!navigator.onLine) return;

        AbsensiQr._loading = true;
        try {
            const ctx = AbsensiQr.ctxInfo();
            const prevDraftIds = new Set(AbsensiQr.draftAktifList().map((s) => Number(s.id)));
            const r = await qrAbsenSesiList(u.id, {
                target: AbsensiQr.target,
                angkatan_id: ctx.angkatanId,
                acara_id: AbsensiQr.target === "panitia" ? ctx.acaraId : null,
            });
            if (r.status === "ERR_BELUM_MIGRASI") {
                AbsensiQr.belumMigrasi = true;
                AbsensiQr.sesiList = [];
                AbsensiQr.renderBanner();
                if (AbsensiQr.open) AbsensiQr.renderModal();
                return;
            }
            AbsensiQr.belumMigrasi = false;
            if (r.status !== "OK") {
                if (!silent) showToast(AbsensiQr.pesan(r.status), "error");
                return;
            }
            AbsensiQr.syncClock(r.server_now);
            AbsensiQr.isOperator = !!r.is_operator || AbsensiQr.bolehKelola();
            AbsensiQr.sesiList = Array.isArray(r.sesi) ? r.sesi : [];

            const autoPub = Number(r.auto_published || 0);
            if (autoPub > 0) {
                showToast("Waktu sesi tiba! Draft QR otomatis masuk ke list absen.", "success");
                AbsensiQr.notifyPublished();
            }

            // Jika sesi yang sedang dibuka ternyata baru saja ter-publish
            if (AbsensiQr.sesiAktifId && !AbsensiQr.sesiAktif()) {
                if (prevDraftIds.has(Number(AbsensiQr.sesiAktifId))) {
                    AbsensiQr.kameraStop();
                    AbsensiQr.sesiAktifId = null;
                    if (AbsensiQr.open) AbsensiQr.renderModal();
                } else {
                    AbsensiQr.sesiAktifId = null;
                }
            }

            AbsensiQr.renderBanner();
            if (AbsensiQr.open) {
                AbsensiQr.sinkronModalRingan();
            }
        } catch (err) {
            console.error(err);
            if (!silent) showToast("Gagal memuat sesi QR: " + (err.message || "cek koneksi"), "error");
        } finally {
            AbsensiQr._loading = false;
        }
    },

    // Update konten modal tanpa mengganggu kamera / QR canvas / ketikan form
    sinkronModalRingan() {
        if (AbsensiQr.tab === "kelola") {
            if (AbsensiQr.sesiAktif()) {
                AbsensiQr.renderSesiMeta();
                AbsensiQr.renderDraftListOnly();
            } else {
                // Hanya re-render daftar sesi, jangan timpa input form buat sesi
                const listEl = document.getElementById("qrSesiDaftarWrap");
                if (listEl) listEl.innerHTML = AbsensiQr.htmlDaftarSesi();
                else AbsensiQr.renderModal();
            }
        } else if (AbsensiQr.tab === "kartu") {
            AbsensiQr.renderKartuStatus();
        }
    },

    mulaiPolling() {
        AbsensiQr.stopPolling();
        AbsensiQr._pollTimer = setInterval(() => {
            if (!AbsensiQr.open || document.hidden) return;
            if (AbsensiQr.tab === "kelola" || AbsensiQr.tab === "kartu") {
                AbsensiQr.muat(true);
            }
        }, 5000);
    },

    stopPolling() {
        if (AbsensiQr._pollTimer) {
            clearInterval(AbsensiQr._pollTimer);
            AbsensiQr._pollTimer = null;
        }
    },

    // ============ TICK 1 DETIK (COUNTDOWN PUBLISH + ROTASI QR 20 DTK) ============
    mulaiTick() {
        if (AbsensiQr._tickTimer) clearInterval(AbsensiQr._tickTimer);
        AbsensiQr._tickTimer = setInterval(() => AbsensiQr.onTick(), 1000);
    },

    onTick() {
        const now = AbsensiQr.nowMs();
        // 1) Update semua badge countdown publish_at
        document.querySelectorAll("[data-qr-cd]").forEach((el) => {
            el.textContent = AbsensiQr.fmtCountdown(el.dataset.qrCd);
        });

        // 2) Cek apakah ada sesi draft yang baru jatuh tempo -> trigger auto-publish instan
        const due = AbsensiQr.draftAktifList().some((s) => new Date(s.publish_at).getTime() <= now);
        if (due && !AbsensiQr._autoPubBusy && navigator.onLine) {
            AbsensiQr._autoPubBusy = true;
            AbsensiQr.muat(true).finally(() => {
                setTimeout(() => { AbsensiQr._autoPubBusy = false; }, 4000);
            });
        }

        // 3) Update progress bar & rotasi otomatis QR 20 detik
        if (!AbsensiQr.open || document.hidden) return;
        const currSlot = Math.floor(now / 20000);
        const sisa = Math.max(1, 20 - (Math.floor(now / 1000) % 20));
        const pct = Math.round((sisa / 20) * 100);

        if (AbsensiQr.tab === "kelola" && AbsensiQr.opMode === "tampil" && AbsensiQr.sesiAktif()) {
            const bar = document.getElementById("qrSesiRotBar");
            const lbl = document.getElementById("qrSesiRotLbl");
            if (bar) bar.style.width = pct + "%";
            if (lbl) lbl.innerHTML = `QR berganti otomatis dalam <b>${sisa} dtk</b> · Anti screenshot`;
            const s = AbsensiQr.sesiAktif();
            if (!AbsensiQr.sesiToken || AbsensiQr.sesiToken.sesiId !== s.id || AbsensiQr.sesiToken.slot !== currSlot) {
                AbsensiQr.ambilTokenSesi(s.id);
            }
        } else if (AbsensiQr.tab === "kartu") {
            const bar = document.getElementById("qrKartuRotBar");
            const lbl = document.getElementById("qrKartuRotLbl");
            if (bar) bar.style.width = pct + "%";
            if (lbl) lbl.innerHTML = `QR berganti otomatis dalam <b>${sisa} dtk</b> · Tunjukkan ke kamera operator`;
            if (!AbsensiQr.kartuToken || AbsensiQr.kartuToken.slot !== currSlot) {
                AbsensiQr.ambilTokenKartu();
            }
        }
    },

    // ============ RENDER BANNER HALAMAN UTAMA ============
    renderBanner() {
        const box = document.getElementById("qrDraftBanner");
        if (!box) return;
        const drafts = AbsensiQr.draftAktifList();
        if (!drafts.length) {
            box.innerHTML = "";
            return;
        }
        const isOp = AbsensiQr.bolehKelola();
        box.innerHTML = drafts.map((s) => {
            const sudahSaya = !!s.saya_status;
            const judul = s.kegiatan || s.nama_acara || (s.target === "panitia" ? "Absen Panitia" : (s.target === "kegiatan" ? "Absensi Kegiatan" : "Absensi Rutin"));
            const progressTxt = s.target === "panitia" && s.panitia_total
                ? `${s.jumlah} / ${s.panitia_total} panitia di draft`
                : `${s.jumlah} masuk draft`;
            return `<div class="qr-banner${sudahSaya ? " is-done" : ""}">
                <div class="qr-banner-top">
                    <div class="qr-banner-left">
                        <div class="qr-banner-ico"><i class="fa-solid fa-qrcode"></i></div>
                        <div class="qr-banner-copy">
                            <div class="qr-banner-badges">
                                <span class="qr-live-pill"><span class="qr-live-dot"></span> Draft QR Aktif</span>
                                ${s.tahun_roster ? `<span class="qr-pill blue">Periode ${AbsensiQr.esc(s.tahun_roster)}</span>` : ""}
                                ${s.auto_alpha ? `<span class="qr-pill red">Auto-Alpha ON</span>` : `<span class="qr-pill">Hadir saja</span>`}
                                ${sudahSaya
                                    ? `<span class="qr-pill ok"><i class="fa-solid fa-check"></i> Kamu di draft (${AbsensiQr.esc(s.saya_status)})</span>`
                                    : `<span class="qr-pill warn">Kamu belum absen</span>`}
                            </div>
                            <div class="qr-banner-title">${AbsensiQr.esc(judul)}</div>
                            <div class="qr-banner-meta">
                                <span><i class="fa-solid fa-users"></i> <b>${AbsensiQr.esc(progressTxt)}</b></span>
                                <span><i class="fa-solid fa-clock"></i> Masuk list jam <b>${AbsensiQr.esc(AbsensiQr.fmtJam(s.publish_at))}</b> (sisa <b data-qr-cd="${AbsensiQr.esc(s.publish_at)}">${AbsensiQr.esc(AbsensiQr.fmtCountdown(s.publish_at))}</b>)</span>
                            </div>
                        </div>
                    </div>
                    <div class="qr-banner-acts">
                        ${!sudahSaya ? `<button type="button" class="btn btn-red btn-sm" data-qr-open-scan="1"><i class="fa-solid fa-camera"></i> Scan QR</button>` : ""}
                        ${!sudahSaya ? `<button type="button" class="btn btn-white btn-sm" data-qr-open-kartu="1"><i class="fa-solid fa-id-card"></i> Kartu Saya</button>` : ""}
                        ${isOp ? `<button type="button" class="btn btn-white btn-sm" data-qr-open-sesi="${s.id}"><i class="fa-solid fa-sliders"></i> Kelola Draft</button>` : ""}
                        ${isOp ? `<button type="button" class="btn btn-white btn-sm" data-qr-pub-now="${s.id}" title="Masukkan draft ke list absen sekarang"><i class="fa-solid fa-paper-plane"></i> Publish</button>` : ""}
                    </div>
                </div>
            </div>`;
        }).join("");
    },

    // ============ RENDER MODAL UTAMA ============
    renderModal() {
        const ctx = AbsensiQr.ctxInfo();
        const sub = document.getElementById("qrModalSub");
        if (sub) sub.textContent = ctx.label;

        const isOp = AbsensiQr.bolehKelola();
        const tabsEl = document.getElementById("qrTopTabs");
        if (tabsEl) {
            const tabs = [];
            if (isOp) tabs.push({ id: "kelola", icon: "fa-solid fa-layer-group", label: "Kelola Draft" });
            tabs.push({ id: "scan", icon: "fa-solid fa-camera", label: "Scan QR" });
            tabs.push({ id: "kartu", icon: "fa-solid fa-id-card", label: "Kartu Saya" });
            tabsEl.innerHTML = tabs
                .map((t) => `<button type="button" class="${AbsensiQr.tab === t.id ? "on" : ""}" data-qr-tab="${t.id}"><i class="${t.icon}"></i> ${t.label}</button>`)
                .join("");
        }

        const body = document.getElementById("qrModalBody");
        if (!body) return;

        if (AbsensiQr.belumMigrasi) {
            body.innerHTML = `<div class="qr-box" style="text-align:center">
                <div style="font-size:1.7rem;color:var(--red);margin-bottom:6px"><i class="fa-solid fa-database"></i></div>
                <b style="font-size:0.9rem">Tabel Absen QR v2 belum dipasang</b>
                <p style="font-size:0.76rem;color:var(--gray);margin:6px 0 0">Jalankan file <code>database/migrations/migrasi-absensi-qr-v2.sql</code> di Supabase SQL Editor dulu agar fitur aktif.</p>
            </div>`;
            return;
        }

        if (AbsensiQr.tab === "kelola" && isOp) {
            if (AbsensiQr.sesiAktif()) AbsensiQr.renderKelolaSesi(body);
            else AbsensiQr.renderKelolaDaftar(body);
        } else if (AbsensiQr.tab === "kartu") {
            AbsensiQr.renderTabKartu(body);
        } else {
            AbsensiQr.renderTabScanUser(body);
        }
    },

    // --- TAB KELOLA: DAFTAR SESI + FORM BUAT SESI BARU ---
    htmlDaftarSesi() {
        const drafts = AbsensiQr.draftAktifList();
        const pubs = (AbsensiQr.sesiList || []).filter((s) => s.status === "published").slice(0, 4);
        let html = "";

        if (drafts.length) {
            html += `<div class="qr-box">
                <div class="qr-sec-head">
                    <span><i class="fa-solid fa-bolt"></i> Sesi Draft Berjalan (${drafts.length})</span>
                </div>
                <div class="qr-sesi-list">${drafts.map((s) => {
                    const judul = s.kegiatan || s.nama_acara || "Sesi Absen QR";
                    return `<button type="button" class="qr-sesi-item" data-qr-pick-sesi="${s.id}">
                        <div class="qr-sesi-item-txt">
                            <b>${AbsensiQr.esc(judul)}</b>
                            <small>${AbsensiQr.esc(AbsensiQr.fmtTanggalPendek(s.tanggal))} · ${s.jumlah} di draft · Publish ${AbsensiQr.esc(AbsensiQr.fmtJam(s.publish_at))} (<span data-qr-cd="${AbsensiQr.esc(s.publish_at)}">${AbsensiQr.esc(AbsensiQr.fmtCountdown(s.publish_at))}</span>)</small>
                        </div>
                        <span class="qr-pill warn">Buka <i class="fa-solid fa-arrow-right"></i></span>
                    </button>`;
                }).join("")}</div>
            </div>`;
        }

        if (pubs.length) {
            html += `<div class="qr-box" style="margin-top:12px">
                <div class="qr-sec-head">
                    <span><i class="fa-solid fa-clock-rotate-left"></i> Baru Dipublish</span>
                </div>
                <div class="qr-sesi-list">${pubs.map((s) => {
                    const judul = s.kegiatan || s.nama_acara || "Sesi Absen QR";
                    const rk = s.ringkasan || {};
                    const ring = `${rk.hadir || 0}H · ${rk.izin || 0}I · ${rk.sakit || 0}S · ${rk.alpha || 0}A`;
                    return `<div class="qr-sesi-item is-pub">
                        <div class="qr-sesi-item-txt">
                            <b>${AbsensiQr.esc(judul)}</b>
                            <small>${AbsensiQr.esc(AbsensiQr.fmtTanggalPendek(s.tanggal))} · Masuk list jam ${AbsensiQr.esc(AbsensiQr.fmtJam(s.published_at))}</small>
                        </div>
                        <span class="qr-pill ok">${AbsensiQr.esc(ring)}</span>
                    </div>`;
                }).join("")}</div>
            </div>`;
        }
        return html;
    },

    renderKelolaDaftar(body) {
        const ctx = AbsensiQr.ctxInfo();
        const defPub = AbsensiQr.toLocalDateTimeVal(new Date(AbsensiQr.nowMs() + 30 * 60000));

        if (AbsensiQr.target === "panitia" && !ctx.acara) {
            body.innerHTML = `<div id="qrSesiDaftarWrap">${AbsensiQr.htmlDaftarSesi()}</div>
                <div class="qr-box" style="text-align:center">
                    <i class="fa-solid fa-calendar-xmark" style="font-size:1.6rem;color:var(--red);margin-bottom:6px"></i>
                    <div style="font-weight:900;font-size:0.9rem">Belum ada acara panitia dipilih</div>
                    <p style="font-size:0.76rem;color:var(--gray);margin:5px 0 0">Buat atau pilih dulu acara kepanitiaan di halaman ini sebelum memulai sesi Absen QR.</p>
                </div>`;
            return;
        }

        const isRosterTarget = AbsensiQr.target === "rutin" || AbsensiQr.target === "kegiatan";
        const thList =
            isRosterTarget && typeof Absensi !== "undefined" && Absensi.tahunAktifList
                ? Absensi.tahunAktifList()
                : [];
        const selTahunHtml =
            isRosterTarget
                ? `<div class="field" style="margin-top:8px">
                    <label>Target Roster Periode</label>
                    <select id="qrInpTahun" class="admin-input">
                        ${thList.map((y) => `<option value="${y}"${Number(y) === Number(ctx.tahunRoster) ? " selected" : ""}>Periode ${y}</option>`).join("")}
                        <option value=""${ctx.tahunRoster == null ? " selected" : ""}>Semua tahun aktif angkatan ini</option>
                    </select>
                </div>`
                : `<div class="qr-me-bar" style="margin-bottom:10px;background:var(--white)">
                    <div class="qr-me-ava"><i class="fa-solid fa-users-gear"></i></div>
                    <div class="qr-me-txt">
                        <b>${AbsensiQr.esc(ctx.acara.nama_acara)}</b>
                        <small>${AbsensiQr.esc(AbsensiQr.fmtTanggalPendek(ctx.acara.tanggal))} · ${ctx.roster.length} panitia ditetapkan</small>
                    </div>
                </div>`;

        body.innerHTML = `
            <div id="qrSesiDaftarWrap">${AbsensiQr.htmlDaftarSesi()}</div>
            <div class="qr-box">
                <div class="qr-sec-head">
                    <span><i class="fa-solid fa-plus"></i> Buat Sesi Draft QR Baru</span>
                </div>
                ${isRosterTarget ? `
                    <div class="qr-grid2">
                        <div class="field"><label>Tanggal Absen</label><input type="date" id="qrInpTanggal" class="admin-input" value="${AbsensiQr.esc(ctx.tanggalDefault)}" /></div>
                        <div class="field"><label>Nama Kegiatan</label><input type="text" id="qrInpKegiatan" class="admin-input" placeholder="${AbsensiQr.target === "kegiatan" ? "cth: LDKS / Classmeeting" : "cth: Kumpulan rutin"}" maxlength="120" value="${AbsensiQr.esc(ctx.kegiatanDefault)}" /></div>
                    </div>
                ` : ""}
                ${selTahunHtml}
                <div class="field" style="margin-top:10px">
                    <label>Waktu Masuk List Absen (Auto-Publish)</label>
                    <div class="qr-preset-row">
                        <button type="button" class="qr-preset-btn" data-qr-preset="15" data-qr-target-inp="qrInpPublish">+15 mnt</button>
                        <button type="button" class="qr-preset-btn on" data-qr-preset="30" data-qr-target-inp="qrInpPublish">+30 mnt</button>
                        <button type="button" class="qr-preset-btn" data-qr-preset="60" data-qr-target-inp="qrInpPublish">+60 mnt</button>
                        <button type="button" class="qr-preset-btn" data-qr-preset="120" data-qr-target-inp="qrInpPublish">+2 jam</button>
                    </div>
                    <input type="datetime-local" id="qrInpPublish" class="admin-input" value="${AbsensiQr.esc(defPub)}" />
                </div>
                <label class="qr-toggle-card">
                    <div class="qr-toggle-copy">
                        <b>Otomatis Alpha yang Belum Scan</b>
                        <small>Kalau aktif, semua ${AbsensiQr.target === "panitia" ? "panitia" : "pengurus periode terpilih"} yang belum ada di draft otomatis dicatat <b>Alpha</b> saat waktu publish tiba.</small>
                    </div>
                    <span class="qr-switch">
                        <input type="checkbox" id="qrInpAutoAlpha" />
                        <span class="qr-switch-track"></span>
                    </span>
                </label>
                <button type="button" class="btn btn-red" id="qrBtnBuatSesi" style="margin-top:12px;width:100%;justify-content:center">
                    <i class="fa-solid fa-play"></i> Mulai Sesi Draft QR
                </button>
            </div>
        `;
    },

    // --- TAB KELOLA: CONTROL ROOM SESI DRAFT AKTIF ---
    renderKelolaSesi(body) {
        const s = AbsensiQr.sesiAktif();
        if (!s) { AbsensiQr.renderKelolaDaftar(body); return; }

        body.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px">
                <button type="button" class="btn btn-white btn-sm" data-qr-back-list="1">
                    <i class="fa-solid fa-arrow-left"></i> Daftar / Buat Sesi
                </button>
                <span class="qr-live-pill"><span class="qr-live-dot"></span> Draft Berjalan</span>
            </div>

            <div id="qrSesiMetaWrap"></div>

            <div class="qr-mode-tabs">
                <button type="button" class="${AbsensiQr.opMode === "tampil" ? "on" : ""}" data-qr-opmode="tampil">
                    <i class="fa-solid fa-display"></i> Tampilkan QR (User Scan)
                </button>
                <button type="button" class="${AbsensiQr.opMode === "scan" ? "on" : ""}" data-qr-opmode="scan">
                    <i class="fa-solid fa-camera"></i> Scan Kartu User
                </button>
            </div>

            ${AbsensiQr.opMode === "tampil" ? `
                <div class="qr-stage">
                    <div class="qr-code-frame" id="qrSesiCodeBox">
                        <div class="qr-empty"><div class="spinner"></div>Menyiapkan QR dinamis...</div>
                    </div>
                    <div class="qr-rot-bar"><span id="qrSesiRotBar" style="width:100%"></span></div>
                    <div class="qr-rot-lbl" id="qrSesiRotLbl">QR berganti otomatis tiap <b>20 dtk</b> · Anti screenshot</div>
                    <button type="button" class="btn btn-white btn-sm" id="qrBtnBigQr">
                        <i class="fa-solid fa-expand"></i> Perbesar QR
                    </button>
                </div>
            ` : `
                <div class="qr-box">
                    <div class="qr-cam-box">
                        <video id="qrCamVideo" playsinline muted></video>
                        <div class="qr-cam-reticle" id="qrCamReticle" style="display:none"></div>
                        <div class="qr-cam-idle" id="qrCamIdle">
                            <i class="fa-solid fa-camera"></i>
                            <span>Nyalakan kamera lalu arahkan ke <b>Kartu QR Saya</b> di HP pengurus.</span>
                        </div>
                    </div>
                    <div class="qr-cam-acts">
                        <button type="button" class="btn btn-red btn-sm" id="qrBtnCamStart" data-cam-role="scan_op"><i class="fa-solid fa-camera"></i> Nyalakan Kamera</button>
                        <button type="button" class="btn btn-white btn-sm" id="qrBtnCamFlip" style="display:none"><i class="fa-solid fa-camera-rotate"></i> Balik</button>
                        <button type="button" class="btn btn-white btn-sm" id="qrBtnCamStop" style="display:none"><i class="fa-solid fa-stop"></i> Stop</button>
                    </div>
                    <div id="qrOpFeedback"></div>
                </div>
            `}

            <div class="qr-box" style="margin-top:12px" id="qrDraftSection"></div>
            <div id="qrJadwalSection"></div>

            <div class="qr-foot-acts">
                <button type="button" class="btn btn-white btn-sm" id="qrBtnToggleJadwal">
                    <i class="fa-solid fa-clock"></i> Atur Jadwal
                </button>
                <button type="button" class="btn btn-white btn-sm" id="qrBtnBatalDraft" style="color:var(--red)">
                    <i class="fa-solid fa-trash-can"></i> Batalkan Draft
                </button>
                <button type="button" class="btn btn-red btn-sm" id="qrBtnPublishNow">
                    <i class="fa-solid fa-paper-plane"></i> Publish Sekarang
                </button>
            </div>
        `;

        AbsensiQr.renderSesiMeta();
        AbsensiQr.renderDraftSection();
        AbsensiQr.renderJadwalSection();
        AbsensiQr.renderFeedback("qrOpFeedback", AbsensiQr.lastFeedbackOp);

        if (AbsensiQr.opMode === "tampil") {
            AbsensiQr.ambilTokenSesi(s.id);
        }
    },

    renderSesiMeta() {
        const el = document.getElementById("qrSesiMetaWrap");
        const s = AbsensiQr.sesiAktif();
        if (!el || !s) return;
        const judul = s.kegiatan || s.nama_acara || (s.target === "panitia" ? "Absen Panitia" : (s.target === "kegiatan" ? "Absensi Kegiatan" : "Absensi Rutin"));
        const countTxt = s.target === "panitia" && s.panitia_total
            ? `${s.jumlah} / ${s.panitia_total} panitia`
            : `${s.jumlah} di draft`;
        el.innerHTML = `<div class="qr-sesi-card">
            <div class="qr-sesi-card-top">
                <div style="min-width:0">
                    <h4>${AbsensiQr.esc(judul)}</h4>
                    <div class="qr-sesi-card-sub">
                        ${AbsensiQr.esc(AbsensiQr.fmtTanggalPendek(s.tanggal))}
                        ${s.tahun_roster ? ` · Periode ${AbsensiQr.esc(s.tahun_roster)}` : ""}
                        · ${s.auto_alpha ? "Auto-Alpha ON" : "Hadir saja"}
                    </div>
                </div>
                <span class="qr-pill ok" style="flex-shrink:0">${AbsensiQr.esc(countTxt)}</span>
            </div>
            <div class="qr-sesi-countdown">
                <span><i class="fa-solid fa-clock" style="color:var(--yellow)"></i> Masuk list otomatis jam <b>${AbsensiQr.esc(AbsensiQr.fmtJam(s.publish_at))}</b></span>
                <span class="cd-num" data-qr-cd="${AbsensiQr.esc(s.publish_at)}">${AbsensiQr.esc(AbsensiQr.fmtCountdown(s.publish_at))}</span>
            </div>
        </div>`;
    },

    renderDraftSection() {
        const box = document.getElementById("qrDraftSection");
        const s = AbsensiQr.sesiAktif();
        if (!box || !s) return;
        const rows = Array.isArray(s.draft) ? s.draft : [];

        box.innerHTML = `
            <div class="qr-sec-head">
                <span><i class="fa-solid fa-clipboard-list"></i> Draft Masuk (<span id="qrDraftCount">${rows.length}</span>)</span>
                <button type="button" class="qr-preset-btn${AbsensiQr.manualOpen ? " on" : ""}" id="qrBtnToggleManual">
                    <i class="fa-solid ${AbsensiQr.manualOpen ? "fa-xmark" : "fa-user-plus"}"></i> ${AbsensiQr.manualOpen ? "Tutup" : "Tambah Manual"}
                </button>
            </div>
            ${AbsensiQr.manualOpen ? `
                <div class="qr-manual-box">
                    <div class="qr-grid2">
                        <select id="qrManualStatus" class="admin-input">
                            <option value="hadir">Hadir</option>
                            <option value="izin">Izin</option>
                            <option value="sakit">Sakit</option>
                            <option value="alpha">Alpha</option>
                        </select>
                        <input type="text" id="qrManualAlasan" class="admin-input" placeholder="Alasan (opsional)" maxlength="200" />
                    </div>
                    <input type="text" id="qrManualSearch" class="admin-input" placeholder="Cari nama untuk dimasukkan ke draft..." autocomplete="off" value="${AbsensiQr.esc(AbsensiQr.manualQ)}" />
                    <div class="qr-pick-list" id="qrManualPickList"></div>
                </div>
            ` : ""}
            <div id="qrDraftListWrap"></div>
        `;

        AbsensiQr.renderDraftListOnly();
    },

    renderDraftListOnly() {
        const listWrap = document.getElementById("qrDraftListWrap");
        const s = AbsensiQr.sesiAktif();
        if (!listWrap || !s) {
            if (s) AbsensiQr.renderDraftSection();
            return;
        }
        const rows = Array.isArray(s.draft) ? s.draft : [];
        const cntEl = document.getElementById("qrDraftCount");
        if (cntEl) cntEl.textContent = String(rows.length);

        const metodeLbl = (m) => (m === "scan_sesi" ? "Scan QR" : m === "scan_kartu" ? "Scan Kartu" : "Manual");
        const stCls = (st) => (st === "hadir" ? "ok" : st === "izin" ? "warn" : st === "sakit" ? "blue" : "red");
        const stLbl = (st) => (st === "hadir" ? "Hadir" : st === "izin" ? "Izin" : st === "sakit" ? "Sakit" : "Alpha");

        listWrap.innerHTML = rows.length
            ? `<div class="qr-draft-list">${rows.map((d) => `
                <div class="qr-draft-row">
                    <div class="qr-draft-info">
                        <div class="qr-draft-name">
                            <span>${AbsensiQr.esc(d.nama || "-")}</span>
                            <span class="qr-pill ${stCls(d.status)}">${stLbl(d.status)}</span>
                            <span class="qr-pill">${metodeLbl(d.metode)}</span>
                        </div>
                        <div class="qr-draft-sub">
                            ${AbsensiQr.esc(AbsensiQr.fmtJam(d.scanned_at))}
                            ${d.kelas ? ` · ${AbsensiQr.esc(d.kelas)}` : ""}
                            ${d.alasan ? ` · "${AbsensiQr.esc(d.alasan)}"` : ""}
                        </div>
                    </div>
                    <div class="qr-draft-acts">
                        <button type="button" class="qr-mini-btn" data-qr-cycle-draft="${d.id}" title="Ubah status (Hadir/Izin/Sakit/Alpha)">
                            <i class="fa-solid fa-repeat"></i>
                        </button>
                        <button type="button" class="qr-mini-btn del" data-qr-del-draft="${d.id}" title="Hapus dari draft">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                </div>
            `).join("")}</div>`
            : `<div class="qr-empty">Belum ada yang masuk draft. Tunjukkan QR sesi atau scan kartu pengurus.</div>`;

        if (AbsensiQr.manualOpen) AbsensiQr.renderManualPicker();
    },

    renderManualPicker() {
        const listEl = document.getElementById("qrManualPickList");
        const s = AbsensiQr.sesiAktif();
        if (!listEl || !s) return;
        const ctx = AbsensiQr.ctxInfo();
        const sudah = new Set((s.draft || []).map((d) => AbsensiQr.norm(d.nama)));
        const q = AbsensiQr.norm(AbsensiQr.manualQ);
        const toks = q.split(/\s+/).filter(Boolean);
        const kandidat = (ctx.roster || []).filter((r) => {
            if (sudah.has(AbsensiQr.norm(r.nama))) return false;
            if (!toks.length) return true;
            const hay = AbsensiQr.norm(`${r.nama} ${r.info || ""}`);
            return toks.every((t) => hay.includes(t));
        }).slice(0, 25);

        if (!kandidat.length) {
            listEl.innerHTML = `<div class="qr-empty" style="padding:8px">Tidak ada nama tersedia di roster.</div>`;
            return;
        }
        listEl.innerHTML = kandidat
            .map((r) => `<button type="button" class="qr-pick-item" data-qr-add-nama="${encodeURIComponent(r.nama)}" data-qr-add-pid="${r.panitia_id ?? ""}" data-qr-add-th="${r.tahun ?? ""}">
                <span><i class="fa-solid fa-plus" style="color:var(--red);margin-right:5px"></i>${AbsensiQr.esc(r.nama)}</span>
                ${r.info ? `<small style="color:var(--gray)">${AbsensiQr.esc(r.info)}</small>` : ""}
            </button>`)
            .join("");
    },

    renderJadwalSection() {
        const el = document.getElementById("qrJadwalSection");
        const s = AbsensiQr.sesiAktif();
        if (!el || !s || !AbsensiQr.editJadwalOpen) {
            if (el) el.innerHTML = "";
            return;
        }
        const curVal = AbsensiQr.toLocalDateTimeVal(new Date(s.publish_at));
        el.innerHTML = `<div class="qr-box" style="margin-top:10px">
            <div class="qr-sec-head">
                <span><i class="fa-solid fa-sliders"></i> Ubah Jadwal &amp; Aturan Publish</span>
            </div>
            <div class="field">
                <label>Waktu Publish Baru</label>
                <div class="qr-preset-row">
                    <button type="button" class="qr-preset-btn" data-qr-preset="10" data-qr-target-inp="qrEditPublish">+10 mnt</button>
                    <button type="button" class="qr-preset-btn" data-qr-preset="30" data-qr-target-inp="qrEditPublish">+30 mnt</button>
                    <button type="button" class="qr-preset-btn" data-qr-preset="60" data-qr-target-inp="qrEditPublish">+60 mnt</button>
                </div>
                <input type="datetime-local" id="qrEditPublish" class="admin-input" value="${AbsensiQr.esc(curVal)}" />
            </div>
            <label class="qr-toggle-card">
                <div class="qr-toggle-copy">
                    <b>Otomatis Alpha yang Belum Scan</b>
                    <small>Berlaku saat sesi dipublish otomatis maupun manual.</small>
                </div>
                <span class="qr-switch">
                    <input type="checkbox" id="qrEditAutoAlpha"${s.auto_alpha ? " checked" : ""} />
                    <span class="qr-switch-track"></span>
                </span>
            </label>
            <button type="button" class="btn btn-red btn-sm" id="qrBtnSimpanJadwal" style="margin-top:10px;width:100%;justify-content:center">
                <i class="fa-solid fa-floppy-disk"></i> Simpan Perubahan Jadwal
            </button>
        </div>`;
    },

    // --- TAB 2: SCAN QR (MODE 1 — USER SCAN QR OPERATOR) ---
    renderTabScanUser(body) {
        const drafts = AbsensiQr.draftAktifList();
        const hint = drafts.length
            ? `Ada ${drafts.length} sesi draft aktif. Arahkan kamera ke QR dinamis di HP operator.`
            : "Arahkan kamera ke QR dinamis yang ditampilkan operator absensi.";

        body.innerHTML = `
            <div class="qr-box" style="margin-bottom:0">
                <div class="qr-sec-head">
                    <span><i class="fa-solid fa-camera"></i> Mode 1 · Scan QR Sesi Operator</span>
                </div>
                <div class="qr-cam-box">
                    <video id="qrCamVideo" playsinline muted></video>
                    <div class="qr-cam-reticle" id="qrCamReticle" style="display:none"></div>
                    <div class="qr-cam-idle" id="qrCamIdle">
                        <i class="fa-solid fa-qrcode"></i>
                        <span>${AbsensiQr.esc(hint)}</span>
                    </div>
                </div>
                <div class="qr-cam-acts">
                    <button type="button" class="btn btn-red" id="qrBtnCamStart" data-cam-role="scan_user"><i class="fa-solid fa-camera"></i> Nyalakan Kamera</button>
                    <button type="button" class="btn btn-white" id="qrBtnCamFlip" style="display:none"><i class="fa-solid fa-camera-rotate"></i> Balik</button>
                    <button type="button" class="btn btn-white" id="qrBtnCamStop" style="display:none"><i class="fa-solid fa-stop"></i> Stop</button>
                </div>
                <div id="qrUserFeedback"></div>
            </div>
        `;
        AbsensiQr.renderFeedback("qrUserFeedback", AbsensiQr.lastFeedbackUser);
    },

    // --- TAB 3: KARTU QR SAYA (MODE 2 — USER TAMPILKAN QR PRIBADI) ---
    renderTabKartu(body) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        const nama = (AbsensiQr.kartuToken && AbsensiQr.kartuToken.nama) || u?.nama || u?.username || "Pengurus";
        const meta = AbsensiQr.kartuToken
            ? [AbsensiQr.kartuToken.kelas, AbsensiQr.kartuToken.tahun ? `Periode ${AbsensiQr.kartuToken.tahun}` : ""].filter(Boolean).join(" · ")
            : "Akun OSIS terverifikasi";

        body.innerHTML = `
            <div class="qr-me-bar">
                <div class="qr-me-ava">${AbsensiQr.esc(AbsensiQr.inisial(nama))}</div>
                <div class="qr-me-txt">
                    <b id="qrKartuNama">${AbsensiQr.esc(nama)}</b>
                    <small id="qrKartuMeta">${AbsensiQr.esc(meta || "Akun OSIS terverifikasi")}</small>
                </div>
            </div>
            <div id="qrKartuStatusWrap"></div>
            <div class="qr-stage">
                <div class="qr-code-frame" id="qrKartuCodeBox">
                    <div class="qr-empty"><div class="spinner"></div>Menyiapkan Kartu QR...</div>
                </div>
                <div class="qr-rot-bar"><span id="qrKartuRotBar" style="width:100%"></span></div>
                <div class="qr-rot-lbl" id="qrKartuRotLbl">QR berganti otomatis tiap <b>20 dtk</b> · Tunjukkan ke kamera operator</div>
            </div>
        `;
        AbsensiQr.renderKartuStatus();
        AbsensiQr.ambilTokenKartu();
    },

    renderKartuStatus() {
        const el = document.getElementById("qrKartuStatusWrap");
        if (!el) return;
        const sudah = AbsensiQr.draftAktifList().filter((s) => !!s.saya_status);
        if (!sudah.length) {
            el.innerHTML = "";
            return;
        }
        el.innerHTML = sudah.map((s) => {
            const judul = s.kegiatan || s.nama_acara || "Sesi Absen";
            return `<div class="qr-scan-feedback ok" style="margin:0 0 10px">
                <i class="fa-solid fa-circle-check"></i>
                <div>
                    <div>Sudah masuk draft: ${AbsensiQr.esc(judul)}</div>
                    <small style="font-weight:700;opacity:0.85">Otomatis masuk list absen jam ${AbsensiQr.esc(AbsensiQr.fmtJam(s.publish_at))}</small>
                </div>
            </div>`;
        }).join("");
    },

    renderFeedback(elId, fb) {
        const el = document.getElementById(elId);
        if (!el) return;
        if (!fb) { el.innerHTML = ""; return; }
        const ico = fb.kind === "ok" ? "fa-circle-check" : fb.kind === "info" ? "fa-circle-info" : "fa-triangle-exclamation";
        el.innerHTML = `<div class="qr-scan-feedback ${fb.kind}">
            <i class="fa-solid ${ico}"></i>
            <div>
                <div>${AbsensiQr.esc(fb.title)}</div>
                ${fb.desc ? `<small style="display:block;font-weight:700;opacity:0.88;margin-top:2px">${AbsensiQr.esc(fb.desc)}</small>` : ""}
            </div>
        </div>`;
    },

    // ============ TOKEN QR DINAMIS 20 DETIK ============
    async ambilTokenSesi(sesiId) {
        if (AbsensiQr._tokenBusy || !sesiId) return;
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u) return;
        AbsensiQr._tokenBusy = true;
        try {
            const r = await qrAbsenSesiToken(u.id, sesiId);
            if (r.server_now) AbsensiQr.syncClock(r.server_now);
            if (r.status === "ERR_SESI_PUBLISHED") {
                showToast("Sesi QR sudah masuk ke list absen.", "success");
                AbsensiQr.notifyPublished();
                await AbsensiQr.muat(true);
                return;
            }
            if (r.status !== "OK") {
                const box = document.getElementById("qrSesiCodeBox");
                if (box) box.innerHTML = `<div class="qr-empty">${AbsensiQr.esc(AbsensiQr.pesan(r.status))}</div>`;
                return;
            }
            AbsensiQr.sesiToken = { sesiId, token: r.token, slot: Number(r.slot) };
            AbsensiQr.gambarQrSesi();
        } catch (err) {
            console.error(err);
        } finally {
            AbsensiQr._tokenBusy = false;
        }
    },

    gambarQrSesi() {
        const box = document.getElementById("qrSesiCodeBox");
        if (!box || !AbsensiQr.sesiToken) return;
        AbsensiQr.renderQrCanvas(box, AbsensiQr.sesiToken.token, AbsensiQr.bigQr ? 290 : 220);
    },

    async ambilTokenKartu() {
        if (AbsensiQr._tokenBusy) return;
        AbsensiQr._tokenBusy = true;
        try {
            const r = await qrAbsenKartuToken();
            if (r.server_now) AbsensiQr.syncClock(r.server_now);
            if (r.status !== "OK") {
                const box = document.getElementById("qrKartuCodeBox");
                if (box) box.innerHTML = `<div class="qr-empty">${AbsensiQr.esc(AbsensiQr.pesan(r.status))}</div>`;
                return;
            }
            const slot = Math.floor(AbsensiQr.nowMs() / 20000);
            AbsensiQr.kartuToken = {
                token: r.token,
                slot,
                nama: r.nama,
                kelas: r.kelas,
                tahun: r.tahun,
                di_roster: r.di_roster,
            };
            const nmEl = document.getElementById("qrKartuNama");
            const mtEl = document.getElementById("qrKartuMeta");
            if (nmEl) nmEl.textContent = r.nama || "-";
            if (mtEl) {
                const info = [r.kelas, r.tahun ? `Periode ${r.tahun}` : ""].filter(Boolean).join(" · ");
                mtEl.textContent = info || "Akun OSIS terverifikasi";
            }
            const box = document.getElementById("qrKartuCodeBox");
            if (box) AbsensiQr.renderQrCanvas(box, r.token, 220);
        } catch (err) {
            console.error(err);
        } finally {
            AbsensiQr._tokenBusy = false;
        }
    },

    renderQrCanvas(box, text, size) {
        box.innerHTML = "";
        try {
            if (typeof QRCode === "undefined") {
                box.innerHTML = `<div class="qr-empty">Library QR belum termuat.</div>`;
                return;
            }
            /* eslint-disable no-new */
            new QRCode(box, {
                text: String(text || ""),
                width: size || 220,
                height: size || 220,
                colorDark: "#141013",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.M,
            });
        } catch (e) {
            console.error(e);
            box.innerHTML = `<div class="qr-empty">Gagal menggambar QR.</div>`;
        }
    },

    // ============ AKSI OPERATOR (BUAT, UBAH, MANUAL, PUBLISH, BATAL) ============
    async buatSesi() {
        if (AbsensiQr._saving) return;
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || !OsisAuth.butuh("absensi")) return;
        const ctx = AbsensiQr.ctxInfo();

        let tanggal = ctx.tanggalDefault;
        let kegiatan = ctx.kegiatanDefault;
        let tahunRoster = ctx.tahunRoster;
        if (AbsensiQr.target === "rutin" || AbsensiQr.target === "kegiatan") {
            tanggal = (document.getElementById("qrInpTanggal")?.value || "").trim();
            kegiatan = (document.getElementById("qrInpKegiatan")?.value || "").trim().slice(0, 120);
            const rawTh = document.getElementById("qrInpTahun")?.value || "";
            tahunRoster = rawTh ? parseInt(rawTh, 10) : null;
            if (!tanggal) { showToast("Tanggal absen wajib diisi.", "error"); return; }
        } else if (!ctx.acaraId) {
            showToast("Pilih acara panitia dulu.", "error");
            return;
        }

        const pubRaw = document.getElementById("qrInpPublish")?.value || "";
        const pubDate = pubRaw ? new Date(pubRaw) : null;
        if (!pubDate || isNaN(pubDate)) {
            showToast("Waktu publish wajib diisi dengan benar.", "error");
            return;
        }
        const autoAlpha = !!document.getElementById("qrInpAutoAlpha")?.checked;

        AbsensiQr._saving = true;
        const btn = document.getElementById("qrBtnBuatSesi");
        const htmlLama = btn ? btn.innerHTML : "";
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyiapkan...'; }

        try {
            const r = await qrAbsenSesiBuat(u.id, {
                target: AbsensiQr.target,
                tanggal,
                kegiatan,
                publish_at: pubDate.toISOString(),
                auto_alpha: autoAlpha,
                tahun_roster: tahunRoster,
                acara_id: ctx.acaraId,
                angkatan_id: ctx.angkatanId,
            });
            if (r.status !== "OK") {
                showToast(AbsensiQr.pesan(r.status), "error");
                return;
            }
            if (r.server_now) AbsensiQr.syncClock(r.server_now);
            AbsensiQr.sesiAktifId = Number(r.sesi_id);
            AbsensiQr.opMode = "tampil";
            AbsensiQr.sesiToken = null;
            showToast("Sesi Draft QR dimulai!", "success");
            try { catatAksi("mulai_sesi_qr", `${AbsensiQr.target}: ${kegiatan || tanggal}`); } catch {}
            await AbsensiQr.muat(true);
            AbsensiQr.renderModal();
        } catch (err) {
            console.error(err);
            showToast("Gagal membuat sesi QR: " + (err.message || "cek koneksi"), "error");
        } finally {
            AbsensiQr._saving = false;
            if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = htmlLama; }
        }
    },

    async simpanJadwal() {
        if (AbsensiQr._saving) return;
        const s = AbsensiQr.sesiAktif();
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!s || !u || !OsisAuth.butuh("absensi")) return;

        const pubRaw = document.getElementById("qrEditPublish")?.value || "";
        const pubDate = pubRaw ? new Date(pubRaw) : null;
        if (!pubDate || isNaN(pubDate)) {
            showToast("Format waktu publish tidak valid.", "error");
            return;
        }
        const autoAlpha = !!document.getElementById("qrEditAutoAlpha")?.checked;

        AbsensiQr._saving = true;
        try {
            const r = await qrAbsenSesiUbah(u.id, s.id, {
                publish_at: pubDate.toISOString(),
                auto_alpha: autoAlpha,
            });
            if (r.status !== "OK") {
                showToast(AbsensiQr.pesan(r.status), "error");
                return;
            }
            AbsensiQr.editJadwalOpen = false;
            showToast("Jadwal publish diperbarui.", "success");
            await AbsensiQr.muat(true);
            AbsensiQr.renderJadwalSection();
        } catch (err) {
            console.error(err);
            showToast("Gagal ubah jadwal: " + (err.message || "cek koneksi"), "error");
        } finally {
            AbsensiQr._saving = false;
        }
    },

    async tambahManual(nama, panitiaId, tahun) {
        const s = AbsensiQr.sesiAktif();
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!s || !u || !OsisAuth.butuh("absensi")) return;
        const status = document.getElementById("qrManualStatus")?.value || "hadir";
        const alasan = (document.getElementById("qrManualAlasan")?.value || "").trim().slice(0, 200);
        try {
            const r = await qrAbsenDraftSet(u.id, s.id, {
                nama,
                status,
                alasan,
                panitia_id: panitiaId,
                tahun,
            });
            if (r.status !== "OK") {
                showToast(AbsensiQr.pesan(r.status), "error");
                return;
            }
            showToast(`${nama} masuk draft (${status}).`, "success");
            await AbsensiQr.muat(true);
        } catch (err) {
            console.error(err);
            showToast("Gagal tambah ke draft: " + (err.message || "cek koneksi"), "error");
        }
    },

    async ubahStatusDraft(draftId) {
        const s = AbsensiQr.sesiAktif();
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!s || !u || !OsisAuth.butuh("absensi")) return;
        const row = (s.draft || []).find((d) => Number(d.id) === Number(draftId));
        if (!row) return;
        const urutan = ["hadir", "izin", "sakit", "alpha"];
        const next = urutan[(urutan.indexOf(row.status) + 1) % urutan.length];
        try {
            const r = await qrAbsenDraftSet(u.id, s.id, {
                nama: row.nama,
                status: next,
                alasan: next === "hadir" ? "" : row.alasan || "",
                panitia_id: row.panitia_id || null,
                tahun: row.tahun ?? null,
            });
            if (r.status !== "OK") {
                showToast(AbsensiQr.pesan(r.status), "error");
                return;
            }
            showToast(`${row.nama} diubah ke ${next}.`, "info");
            await AbsensiQr.muat(true);
        } catch (err) {
            console.error(err);
            showToast("Gagal ubah status: " + (err.message || "cek koneksi"), "error");
        }
    },

    async hapusDraft(draftId) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || !OsisAuth.butuh("absensi")) return;
        try {
            const r = await qrAbsenDraftHapus(u.id, draftId);
            if (r.status !== "OK") {
                showToast(AbsensiQr.pesan(r.status), "error");
                return;
            }
            showToast("Dihapus dari draft.", "success");
            await AbsensiQr.muat(true);
        } catch (err) {
            console.error(err);
            showToast("Gagal hapus draft: " + (err.message || "cek koneksi"), "error");
        }
    },

    async publishSekarang(sesiId) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || !sesiId || !OsisAuth.butuh("absensi")) return;
        const s = (AbsensiQr.sesiList || []).find((x) => Number(x.id) === Number(sesiId));
        const infoAlpha = s?.auto_alpha
            ? "<br><b>Auto-Alpha aktif:</b> yang belum ada di draft akan langsung dicatat <b>Alpha</b>."
            : "<br>Hanya daftar di draft yang akan dimasukkan ke list absen.";
        const yakin = await showPopup(
            `Publish draft <b>${AbsensiQr.esc(s?.kegiatan || s?.nama_acara || "Absen QR")}</b> sekarang (${s?.jumlah || 0} di draft)?${infoAlpha}`,
            "confirm"
        );
        if (!yakin) return;

        try {
            const r = await qrAbsenSesiPublish(u.id, sesiId);
            if (r.status !== "OK" && r.status !== "OK_SUDAH") {
                showToast(AbsensiQr.pesan(r.status), "error");
                return;
            }
            const rk = r.ringkasan || {};
            showToast(
                `Berhasil dipublish! ${rk.hadir || 0} hadir` +
                    (rk.alpha ? `, ${rk.alpha} alpha` : "") +
                    (rk.izin ? `, ${rk.izin} izin` : "") +
                    (rk.sakit ? `, ${rk.sakit} sakit` : "") +
                    ".",
                "success"
            );
            try { catatAksi("publish_sesi_qr", `${s?.kegiatan || sesiId}`); } catch {}
            AbsensiQr.kameraStop();
            if (Number(AbsensiQr.sesiAktifId) === Number(sesiId)) AbsensiQr.sesiAktifId = null;
            AbsensiQr.notifyPublished();
            await AbsensiQr.muat(true);
            if (AbsensiQr.open) AbsensiQr.renderModal();
        } catch (err) {
            console.error(err);
            showToast("Gagal publish draft: " + (err.message || "cek koneksi"), "error");
        }
    },

    async batalkanDraft(sesiId) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || !sesiId || !OsisAuth.butuh("absensi")) return;
        const yakin = await showPopup(
            "Batalkan & hapus sesi draft QR ini? Semua data sementara di draft tidak akan dimasukkan ke list absen.",
            "confirm"
        );
        if (!yakin) return;

        try {
            const r = await qrAbsenSesiBatal(u.id, sesiId);
            if (r.status !== "OK") {
                showToast(AbsensiQr.pesan(r.status), "error");
                return;
            }
            showToast("Draft QR dibatalkan.", "success");
            AbsensiQr.kameraStop();
            AbsensiQr.sesiAktifId = null;
            await AbsensiQr.muat(true);
            if (AbsensiQr.open) AbsensiQr.renderModal();
        } catch (err) {
            console.error(err);
            showToast("Gagal batalkan draft: " + (err.message || "cek koneksi"), "error");
        }
    },

    // ============ KAMERA SCANNER (BarcodeDetector + jsQR FALLBACK) ============
    async kameraMulai(role) {
        AbsensiQr.kameraStop();
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            showToast("Browser tidak mendukung akses kamera. Pastikan pakai HTTPS.", "error");
            return;
        }
        const video = document.getElementById("qrCamVideo");
        if (!video) return;

        try {
            AbsensiQr.cam.stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: AbsensiQr.cam.facing },
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                },
                audio: false,
            });
        } catch (err) {
            console.error(err);
            showToast("Kamera gagal dinyalakan: " + (err.message || "izin kamera ditolak"), "error");
            return;
        }

        video.srcObject = AbsensiQr.cam.stream;
        try { await video.play(); } catch {}

        AbsensiQr.cam.active = true;
        AbsensiQr.cam.role = role;
        AbsensiQr.cam.busy = false;
        AbsensiQr.cam.cooldownUntil = 0;

        // Coba hardware BarcodeDetector dulu (lebih cepat di Chrome Android), fallback jsQR
        AbsensiQr.cam.detector = null;
        if ("BarcodeDetector" in window) {
            try {
                AbsensiQr.cam.detector = new window.BarcodeDetector({ formats: ["qr_code"] });
            } catch {
                AbsensiQr.cam.detector = null;
            }
        }
        if (!AbsensiQr.cam.canvas) {
            AbsensiQr.cam.canvas = document.createElement("canvas");
            AbsensiQr.cam.ctx = AbsensiQr.cam.canvas.getContext("2d", { willReadFrequently: true });
        }

        const idle = document.getElementById("qrCamIdle");
        const ret = document.getElementById("qrCamReticle");
        const bStart = document.getElementById("qrBtnCamStart");
        const bFlip = document.getElementById("qrBtnCamFlip");
        const bStop = document.getElementById("qrBtnCamStop");
        if (idle) idle.style.display = "none";
        if (ret) ret.style.display = "";
        if (bStart) bStart.style.display = "none";
        if (bFlip) bFlip.style.display = "";
        if (bStop) bStop.style.display = "";

        AbsensiQr.scanLoop();
    },

    kameraBalik() {
        const role = AbsensiQr.cam.role || (AbsensiQr.tab === "kelola" ? "scan_op" : "scan_user");
        AbsensiQr.cam.facing = AbsensiQr.cam.facing === "environment" ? "user" : "environment";
        AbsensiQr.kameraMulai(role);
    },

    kameraStop() {
        AbsensiQr.cam.active = false;
        if (AbsensiQr.cam.timer) {
            clearTimeout(AbsensiQr.cam.timer);
            AbsensiQr.cam.timer = null;
        }
        if (AbsensiQr.cam.stream) {
            try { AbsensiQr.cam.stream.getTracks().forEach((t) => t.stop()); } catch {}
            AbsensiQr.cam.stream = null;
        }
        const video = document.getElementById("qrCamVideo");
        if (video) { try { video.srcObject = null; } catch {} }
        const idle = document.getElementById("qrCamIdle");
        const ret = document.getElementById("qrCamReticle");
        const bStart = document.getElementById("qrBtnCamStart");
        const bFlip = document.getElementById("qrBtnCamFlip");
        const bStop = document.getElementById("qrBtnCamStop");
        if (idle) idle.style.display = "";
        if (ret) ret.style.display = "none";
        if (bStart) bStart.style.display = "";
        if (bFlip) bFlip.style.display = "none";
        if (bStop) bStop.style.display = "none";
    },

    async scanLoop() {
        if (!AbsensiQr.cam.active) return;
        const video = document.getElementById("qrCamVideo");
        if (video && video.readyState >= 2 && video.videoWidth > 0 && !AbsensiQr.cam.busy) {
            try {
                let raw = "";
                if (AbsensiQr.cam.detector) {
                    const found = await AbsensiQr.cam.detector.detect(video);
                    if (found && found.length && found[0].rawValue) {
                        raw = String(found[0].rawValue).trim();
                    }
                } else if (typeof jsQR === "function") {
                    const maxW = 540;
                    const scale = Math.min(1, maxW / video.videoWidth);
                    const w = Math.round(video.videoWidth * scale);
                    const h = Math.round(video.videoHeight * scale);
                    AbsensiQr.cam.canvas.width = w;
                    AbsensiQr.cam.canvas.height = h;
                    AbsensiQr.cam.ctx.drawImage(video, 0, 0, w, h);
                    const img = AbsensiQr.cam.ctx.getImageData(0, 0, w, h);
                    const res = jsQR(img.data, w, h, { inversionAttempts: "attemptBoth" });
                    if (res && res.data) raw = String(res.data).trim();
                }
                if (raw) await AbsensiQr.tanganiHasilScan(raw);
            } catch {
                /* abaikan frame error */
            }
        }
        if (AbsensiQr.cam.active) {
            AbsensiQr.cam.timer = setTimeout(() => AbsensiQr.scanLoop(), 120);
        }
    },

    async tanganiHasilScan(raw) {
        const now = Date.now();
        if (AbsensiQr.cam.busy || now < AbsensiQr.cam.cooldownUntil) return;
        if (raw === AbsensiQr.cam.lastCode && now - AbsensiQr.cam.lastCodeAt < 3000) return;

        AbsensiQr.cam.lastCode = raw;
        AbsensiQr.cam.lastCodeAt = now;
        AbsensiQr.cam.cooldownUntil = now + 1800;
        AbsensiQr.cam.busy = true;

        try {
            if (AbsensiQr.cam.role === "scan_user") {
                // MODE 1: User scan QR dinamis sesi operator
                if (!raw.startsWith("QR1|S|")) {
                    const msg = raw.startsWith("QR1|U|")
                        ? AbsensiQr.pesan("ERR_BUKAN_QR_SESI")
                        : AbsensiQr.pesan("ERR_TOKEN");
                    AbsensiQr.beep(false);
                    AbsensiQr.lastFeedbackUser = { kind: "err", title: "QR tidak sesuai", desc: msg };
                    AbsensiQr.renderFeedback("qrUserFeedback", AbsensiQr.lastFeedbackUser);
                    return;
                }
                const r = await qrAbsenScanSesi(raw);
                if (r.status === "OK" || r.status === "OK_SUDAH") {
                    AbsensiQr.beep(true);
                    try { navigator.vibrate?.(70); } catch {}
                    const keg = r.kegiatan || "Sesi Absen";
                    const pubJam = AbsensiQr.fmtJam(r.publish_at);
                    AbsensiQr.lastFeedbackUser = {
                        kind: r.status === "OK" ? "ok" : "info",
                        title: r.status === "OK" ? `Masuk draft! (${r.nama || "-"})` : `Kamu sudah di draft (${r.nama || "-"})`,
                        desc: `${keg} · Masuk ke list absen otomatis jam ${pubJam}.`,
                    };
                    AbsensiQr.renderFeedback("qrUserFeedback", AbsensiQr.lastFeedbackUser);
                    showToast(AbsensiQr.lastFeedbackUser.title, r.status === "OK" ? "success" : "info");
                    try { catatAksi("absen_qr_scan_sesi", String(r.nama || "")); } catch {}
                    // Matikan kamera setelah user sendiri berhasil absen
                    AbsensiQr.kameraStop();
                    await AbsensiQr.muat(true);
                } else {
                    AbsensiQr.beep(false);
                    try { navigator.vibrate?.([40, 60, 40]); } catch {}
                    const msg = AbsensiQr.pesan(r.status, r);
                    AbsensiQr.lastFeedbackUser = { kind: "err", title: "Gagal absen", desc: msg };
                    AbsensiQr.renderFeedback("qrUserFeedback", AbsensiQr.lastFeedbackUser);
                    showToast(msg, "error");
                }
            } else {
                // MODE 2: Operator scan Kartu QR pribadi user
                const s = AbsensiQr.sesiAktif();
                const u = OsisAuth.getUser && OsisAuth.getUser();
                if (!s || !u) return;
                if (!raw.startsWith("QR1|U|")) {
                    const msg = raw.startsWith("QR1|S|")
                        ? AbsensiQr.pesan("ERR_BUKAN_KARTU")
                        : AbsensiQr.pesan("ERR_TOKEN");
                    AbsensiQr.beep(false);
                    AbsensiQr.lastFeedbackOp = { kind: "err", title: "QR tidak sesuai", desc: msg };
                    AbsensiQr.renderFeedback("qrOpFeedback", AbsensiQr.lastFeedbackOp);
                    return;
                }
                const r = await qrAbsenScanKartu(u.id, s.id, raw);
                if (r.status === "OK" || r.status === "OK_SUDAH") {
                    AbsensiQr.beep(true);
                    try { navigator.vibrate?.(60); } catch {}
                    AbsensiQr.lastFeedbackOp = {
                        kind: r.status === "OK" ? "ok" : "info",
                        title: (r.status === "OK" ? "Masuk draft: " : "Sudah di draft: ") + (r.nama || "-"),
                        desc: r.kelas ? `Kelas ${r.kelas}` : "Tersimpan di draft sesi ini.",
                    };
                    AbsensiQr.renderFeedback("qrOpFeedback", AbsensiQr.lastFeedbackOp);
                    showToast(AbsensiQr.lastFeedbackOp.title, r.status === "OK" ? "success" : "info");
                    try { catatAksi("absen_qr_scan_kartu", String(r.nama || "")); } catch {}
                    await AbsensiQr.muat(true);
                } else {
                    AbsensiQr.beep(false);
                    try { navigator.vibrate?.([40, 60, 40]); } catch {}
                    const msg = AbsensiQr.pesan(r.status, r);
                    AbsensiQr.lastFeedbackOp = { kind: "err", title: r.nama || "Gagal scan kartu", desc: msg };
                    AbsensiQr.renderFeedback("qrOpFeedback", AbsensiQr.lastFeedbackOp);
                    showToast(msg, "error");
                }
            }
        } catch (err) {
            console.error(err);
            showToast("Gagal memproses QR: " + (err.message || "cek koneksi"), "error");
        } finally {
            AbsensiQr.cam.busy = false;
            AbsensiQr.cam.cooldownUntil = Date.now() + 1400;
        }
    },
};

window.AbsensiQr = AbsensiQr;
document.addEventListener("DOMContentLoaded", () => AbsensiQr.init());
