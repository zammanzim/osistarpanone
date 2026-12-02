// =========================================================================
// ABSEN KHUSUS PANITIA ACARA — halaman khusus OSIS (osis/absensi-panitia.html)
// Alur:
// 1) Buat Acara + tetapkan siapa saja anggota yang jadi panitia di hari acara.
// 2) Di hari H, ceklis cepat per orang: Ada (hadir) / Izin / Sakit / Alpha.
// Data terpisah dari osis_absensi rutin supaya tidak bentrok tanggal/statistik.
// =========================================================================

const AbsensiPanitia = {
    acaraList: [],
    panitiaList: [],
    acaraAktifId: null,
    belumMigrasi: false,

    filter: {
        q: "",
        tanggal: "",
        status: "",
        subtab: "semua", // semua | belum | hadir | tidak
        sie: "",
    },

    roster: {
        semua: [],
        periodeTahun: [],
        tahunAktifCfg: [],
        tahunDefaultCfg: null,
        siap: false,
    },

    form: {
        editId: null,
        tahunFokus: 0, // 0 = semua tahun aktif
        q: "",
        dipilih: [], // [{ nama, tahun, sie }]
        saving: false,
    },

    alasanModal: {
        panitiaId: null,
        saving: false,
    },

    view: {
        detailOpen: false,
        editMode: false,
    },

    _busyIds: new Set(),
    _bulkBusy: false,

    STATUS_VALID: ["belum", "hadir", "izin", "sakit", "alpha"],

    async init() {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") {
            location.replace("../login");
            return;
        }

        AbsensiPanitia.pulihkanPilihanAcara();
        AbsensiPanitia.terapkanAkses();
        AbsensiPanitia.pasangEvent();

        if (typeof FormPersist !== "undefined") {
            FormPersist.watch("apAcaraForm", {
                fields: ["apFormNama", "apFormTanggal", "apFormLokasi", "apFormCatatan"],
                observe: "#apPanitiaRows",
                isEditing: () => !!AbsensiPanitia.form.editId,
                collect: () => ({ dipilih: AbsensiPanitia.form.dipilih.map((x) => ({ ...x })) }),
            });
        }

        // Segarkan hak akses di background tanpa menahan render pertama
        if (typeof OsisAuth.refreshAkses === "function") {
            OsisAuth.refreshAkses()
                .then(() => {
                    AbsensiPanitia.terapkanAkses();
                    AbsensiPanitia.render();
                })
                .catch(() => {});
        }

        await AbsensiPanitia.muat();
        AbsensiPanitia.muatRoster().catch(() => {});
    },

    pasangEvent() {
        document.getElementById("btnBuatAcara")?.addEventListener("click", () => AbsensiPanitia.bukaForm());
        document.getElementById("btnBatalApAcara")?.addEventListener("click", () => AbsensiPanitia.tutupForm());
        document.getElementById("btnSimpanApAcara")?.addEventListener("click", () => AbsensiPanitia.simpanAcara());

        document.getElementById("btnBatalApAlasan")?.addEventListener("click", () => AbsensiPanitia.tutupAlasan());
        document.getElementById("btnSimpanApAlasan")?.addEventListener("click", () => AbsensiPanitia.simpanAlasan());
        document.getElementById("apAlasanInput")?.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                AbsensiPanitia.simpanAlasan();
            }
        });

        // Pencarian & filter atas
        ["apFilterQ", "apFilterTanggal", "apFilterStatus"].forEach((id) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener("input", () => AbsensiPanitia.bacaFilter());
            if (id !== "apFilterQ") el.addEventListener("change", () => AbsensiPanitia.bacaFilter());
        });
        document.getElementById("btnClearApQ")?.addEventListener("click", () => {
            const el = document.getElementById("apFilterQ");
            if (el) {
                el.value = "";
                el.focus();
            }
            AbsensiPanitia.bacaFilter();
        });
        document.getElementById("btnResetApFilter")?.addEventListener("click", () => AbsensiPanitia.resetFilter());

        // Pilih acara di sidebar kiri
        document.getElementById("apAcaraRail")?.addEventListener("click", (e) => {
            const btn = e.target.closest("[data-ap-acara]");
            if (!btn) return;
            const id = Number(btn.dataset.apAcara || 0);
            if (id) AbsensiPanitia.pilihAcara(id);
        });

        // Filter per Sie di sidebar kiri
        document.getElementById("apSieList")?.addEventListener("click", (e) => {
            const btn = e.target.closest("[data-ap-sie]");
            if (!btn) return;
            const sie = decodeURIComponent(btn.dataset.apSie || "");
            AbsensiPanitia.filter.sie = AbsensiPanitia.filter.sie === sie ? "" : sie;
            AbsensiPanitia.render();
        });

        // Delegasi klik di area utama (tap status, alasan, subtab, edit, hapus, aksi massal)
        document.getElementById("apMainWrap")?.addEventListener("click", (e) => {
            const tap = e.target.closest("[data-ap-tap]");
            if (tap) {
                const pid = Number(tap.dataset.apId || 0);
                const st = tap.dataset.apTap || "";
                if (pid && st) AbsensiPanitia.tapStatus(pid, st);
                return;
            }
            const noteBtn = e.target.closest("[data-ap-note]");
            if (noteBtn) {
                const pid = Number(noteBtn.dataset.apNote || 0);
                if (pid) AbsensiPanitia.bukaAlasan(pid);
                return;
            }
            const sub = e.target.closest("[data-ap-subtab]");
            if (sub) {
                AbsensiPanitia.filter.subtab = sub.dataset.apSubtab || "semua";
                AbsensiPanitia.render();
                return;
            }
            const clrSie = e.target.closest("[data-ap-clearsie]");
            if (clrSie) {
                AbsensiPanitia.filter.sie = "";
                AbsensiPanitia.render();
                return;
            }
            if (e.target.closest("[data-ap-buat]")) {
                AbsensiPanitia.bukaForm();
                return;
            }
            const ed = e.target.closest("[data-ap-edit]");
            if (ed) {
                AbsensiPanitia.editAcara(Number(ed.dataset.apEdit || 0));
                return;
            }
            const del = e.target.closest("[data-ap-hapus]");
            if (del) {
                AbsensiPanitia.hapusAcara(Number(del.dataset.apHapus || 0));
                return;
            }
            const sisa = e.target.closest("[data-ap-sisa-alpha]");
            if (sisa) {
                AbsensiPanitia.aksiMassal(Number(sisa.dataset.apSisaAlpha || 0));
                return;
            }
            const det = e.target.closest("[data-ap-detail]");
            if (det) {
                const buka = det.dataset.apDetail === "1";
                AbsensiPanitia.view.detailOpen = buka;
                if (!buka) AbsensiPanitia.view.editMode = false;
                AbsensiPanitia.render();
                return;
            }
            if (e.target.closest("[data-ap-toggle-edit]")) {
                if (!AbsensiPanitia.bolehKelola()) return;
                const next = !AbsensiPanitia.view.editMode;
                AbsensiPanitia.view.editMode = next;
                if (next) AbsensiPanitia.view.detailOpen = true;
                AbsensiPanitia.render();
            }
        });

        // Interaksi di dalam modal Form Acara & Panitia
        document.getElementById("apFormTahunTabs")?.addEventListener("click", (e) => {
            const b = e.target.closest("[data-ap-ftahun]");
            if (!b) return;
            AbsensiPanitia.form.tahunFokus = Number(b.dataset.apFtahun || 0);
            AbsensiPanitia.renderFormPicker();
        });
        document.getElementById("apRosterSearch")?.addEventListener("input", (e) => {
            AbsensiPanitia.form.q = e.target.value || "";
            AbsensiPanitia.renderFormPicker();
        });
        document.getElementById("apRosterSearch")?.addEventListener("paste", (e) => AbsensiPanitia.handlePasteMultiNama(e));
        document.getElementById("apRosterSearch")?.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
                e.preventDefault();
                const parsed = AbsensiPanitia.parseNamaBebas(AbsensiPanitia.form.q || "");
                if (parsed.length > 1) {
                    AbsensiPanitia.tambahNamaManual();
                    return;
                }
                const firstBtn = document.querySelector("#apRosterBelum [data-ap-pick]");
                if (firstBtn) {
                    AbsensiPanitia.tambahKePilihan(
                        decodeURIComponent(firstBtn.dataset.apPick || ""),
                        firstBtn.dataset.apTahun ? Number(firstBtn.dataset.apTahun) : null
                    );
                } else {
                    AbsensiPanitia.tambahNamaManual();
                }
            }
        });
        document.getElementById("apRosterBelum")?.addEventListener("click", (e) => {
            if (e.target.closest("[data-ap-pick-custom]")) {
                AbsensiPanitia.tambahNamaManual();
                return;
            }
            const b = e.target.closest("[data-ap-pick]");
            if (!b) return;
            const nama = decodeURIComponent(b.dataset.apPick || "");
            const th = b.dataset.apTahun ? Number(b.dataset.apTahun) : null;
            AbsensiPanitia.tambahKePilihan(nama, th);
        });
        document.getElementById("btnPilihSemuaRoster")?.addEventListener("click", () => AbsensiPanitia.pilihSemuaTersaring());
        document.getElementById("btnSalinPanitia")?.addEventListener("click", () => AbsensiPanitia.salinDariAcaraLain());
        document.getElementById("btnKosongkanPanitia")?.addEventListener("click", () => {
            if (!AbsensiPanitia.form.dipilih.length) return;
            AbsensiPanitia.form.dipilih = [];
            AbsensiPanitia.renderSelectedRows();
            AbsensiPanitia.renderFormPicker();
            if (typeof FormPersist !== "undefined") FormPersist.touch("apAcaraForm");
        });
        document.getElementById("apPanitiaRows")?.addEventListener("click", (e) => {
            const rm = e.target.closest("[data-ap-rm]");
            if (!rm) return;
            const k = decodeURIComponent(rm.dataset.apRm || "");
            AbsensiPanitia.form.dipilih = AbsensiPanitia.form.dipilih.filter((x) => AbsensiPanitia.norm(x.nama) !== k);
            AbsensiPanitia.renderSelectedRows();
            AbsensiPanitia.renderFormPicker();
            if (typeof FormPersist !== "undefined") FormPersist.touch("apAcaraForm");
        });
        document.getElementById("apPanitiaRows")?.addEventListener("input", (e) => {
            const inp = e.target.closest("[data-ap-sie-inp]");
            if (!inp) return;
            const k = decodeURIComponent(inp.dataset.apSieInp || "");
            const row = AbsensiPanitia.form.dipilih.find((x) => AbsensiPanitia.norm(x.nama) === k);
            if (row) {
                row.sie = inp.value || "";
                if (typeof FormPersist !== "undefined") FormPersist.touch("apAcaraForm");
            }
        });

        // Klik luar & ESC modal
        ["apAcaraForm", "apAlasanModal"].forEach((id) => {
            document.getElementById(id)?.addEventListener("click", (e) => {
                if (e.target.id !== id) return;
                if (id === "apAcaraForm") AbsensiPanitia.tutupForm();
                else AbsensiPanitia.tutupAlasan();
            });
        });
        document.addEventListener("keydown", (e) => {
            if (e.key !== "Escape") return;
            if (document.getElementById("apAlasanModal")?.classList.contains("open")) {
                AbsensiPanitia.tutupAlasan();
                return;
            }
            if (document.getElementById("apAcaraForm")?.classList.contains("open")) {
                AbsensiPanitia.tutupForm();
            }
        });
    },

    // ============ HELPER DASAR ============
    norm(s) {
        return String(s || "").trim().toLowerCase();
    },

    parseNamaBebas(raw) {
        const parts = String(raw || "").split(/[,;\r\n]+/);
        const seen = new Set();
        const hasil = [];
        for (const p of parts) {
            let s = p.trim();
            if (!s) continue;
            // Bersihkan penomoran/bullet otomatis bila hasil paste dari chat
            const stripped = s.replace(/^(?:[-•*]|\d+[.)])\s+/, "").trim();
            if (stripped) s = stripped;
            s = s.slice(0, 80).trim();
            if (!s) continue;
            const k = AbsensiPanitia.norm(s);
            if (seen.has(k)) continue;
            seen.add(k);
            hasil.push(s);
        }
        return hasil;
    },

    handlePasteMultiNama(e) {
        const txt = e.clipboardData?.getData("text");
        if (!txt || !/[\r\n]/.test(txt)) return;
        e.preventDefault();
        const el = e.target;
        const clean = txt
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .join(", ");
        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? el.value.length;
        const maxLen = el.maxLength > 0 ? el.maxLength : 2000;
        const next = (el.value.slice(0, start) + clean + el.value.slice(end)).slice(0, maxLen);
        el.value = next;
        const pos = Math.min(start + clean.length, el.value.length);
        try { el.setSelectionRange(pos, pos); } catch {}
        el.dispatchEvent(new Event("input", { bubbles: true }));
    },

    cocokQuery(teks, q) {
        const toks = AbsensiPanitia.norm(q).split(/\s+/).filter(Boolean);
        if (!toks.length) return true;
        const target = AbsensiPanitia.norm(teks);
        return toks.every((t) => target.includes(t));
    },

    bolehKelola() {
        return !!(typeof OsisAuth !== "undefined" && OsisAuth.bisa && OsisAuth.bisa("absensi"));
    },

    terapkanAkses() {
        const boleh = AbsensiPanitia.bolehKelola();
        const btn = document.getElementById("btnBuatAcara");
        if (btn) btn.style.display = boleh ? "" : "none";
    },

    pulihkanScroll() {
        const ada = ["apAcaraForm", "apAlasanModal", "absenQrModal"].some((id) =>
            document.getElementById(id)?.classList.contains("open")
        );
        if (!ada) document.body.style.overflow = "";
    },

    kunciSessionAcara() {
        const angId = typeof DbScope !== "undefined" && DbScope.angkatanId ? DbScope.angkatanId() : null;
        return "ap_acara_aktif" + (angId ? "_ang_" + angId : "");
    },

    pulihkanPilihanAcara() {
        try {
            const p = new URLSearchParams(location.search);
            const qId = Number(p.get("acara") || 0);
            if (qId > 0) {
                AbsensiPanitia.acaraAktifId = qId;
                return;
            }
            const saved = Number(sessionStorage.getItem(AbsensiPanitia.kunciSessionAcara()) || 0);
            if (saved > 0) AbsensiPanitia.acaraAktifId = saved;
        } catch {}
    },

    simpanPilihanAcara(id) {
        const prev = AbsensiPanitia.acaraAktifId;
        const next = id ? Number(id) : null;
        AbsensiPanitia.acaraAktifId = next;
        try {
            if (next) sessionStorage.setItem(AbsensiPanitia.kunciSessionAcara(), String(next));
            else sessionStorage.removeItem(AbsensiPanitia.kunciSessionAcara());
        } catch {}
        if (prev !== next) {
            try { window.AbsensiQr?.onContextChange?.(); } catch {}
        }
    },

    hariIni() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },

    fmtTanggalPanjang(t) {
        if (!t) return "-";
        const d = new Date(t + "T00:00:00");
        if (isNaN(d)) return t;
        return d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    },

    fmtTanggalPendek(t) {
        if (!t) return "-";
        const d = new Date(t + "T00:00:00");
        if (isNaN(d)) return t;
        return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
    },

    labelStatus(s) {
        if (s === "hadir") return "Hadir";
        if (s === "izin") return "Izin";
        if (s === "sakit") return "Sakit";
        if (s === "alpha") return "Alpha";
        return "Belum";
    },

    // ============ MUAT DATA ACARA & PANITIA ============
    async muat() {
        const cAcara = typeof Cache !== "undefined" ? Cache.get("absensi_acara") : null;
        const cPanitia = typeof Cache !== "undefined" ? Cache.get("absensi_panitia") : null;
        if (Array.isArray(cAcara) || Array.isArray(cPanitia)) {
            AbsensiPanitia.acaraList = Array.isArray(cAcara) ? cAcara : [];
            AbsensiPanitia.panitiaList = Array.isArray(cPanitia) ? cPanitia : [];
            AbsensiPanitia.pastikanAcaraAktif();
            AbsensiPanitia.render();
        }
        await AbsensiPanitia.segarkan(true);
    },

    async segarkan(silentIfCached = false) {
        try {
            const [freshAcara, freshPanitia] = await Promise.all([
                getAbsensiAcara(),
                getAbsensiPanitia(),
            ]);
            AbsensiPanitia.belumMigrasi = !!(freshAcara?._belumMigrasi || freshPanitia?._belumMigrasi);
            const mBox = document.getElementById("apMigrasiNotice");
            if (mBox) mBox.style.display = AbsensiPanitia.belumMigrasi ? "" : "none";

            AbsensiPanitia.acaraList = Array.isArray(freshAcara) ? freshAcara : [];
            AbsensiPanitia.panitiaList = Array.isArray(freshPanitia) ? freshPanitia : [];
            AbsensiPanitia.pastikanAcaraAktif();
            AbsensiPanitia.render();
        } catch (err) {
            console.error(err);
            if (!silentIfCached || !AbsensiPanitia.acaraList.length) {
                const wrap = document.getElementById("apMainWrap");
                if (wrap && !AbsensiPanitia.acaraList.length) {
                    wrap.innerHTML = `<div class="ap-card"><div class="ap-panel-empty">Gagal memuat data absen panitia: ${escapeHtml(err.message || "Error")}</div></div>`;
                }
            }
        }
    },

    pastikanAcaraAktif() {
        const list = AbsensiPanitia.acaraTersaringRail();
        const basis = list.length ? list : AbsensiPanitia.acaraList;
        if (!basis.length) {
            AbsensiPanitia.acaraAktifId = null;
            return;
        }
        const masihAda = basis.some((a) => Number(a.id) === Number(AbsensiPanitia.acaraAktifId));
        if (masihAda) return;
        const hariIni = AbsensiPanitia.hariIni();
        const acaraHariIni = basis.find((a) => String(a.tanggal) === hariIni);
        AbsensiPanitia.simpanPilihanAcara((acaraHariIni || basis[0]).id);
    },

    pilihAcara(id) {
        AbsensiPanitia.simpanPilihanAcara(id);
        AbsensiPanitia.filter.sie = "";
        AbsensiPanitia.filter.subtab = "semua";
        AbsensiPanitia.view.detailOpen = false;
        AbsensiPanitia.view.editMode = false;
        AbsensiPanitia.render();
    },

    // ============ ROSTER PENGURUS & TAHUN AKTIF ============
    async muatRoster() {
        try {
            const cPeriode = typeof Cache !== "undefined" ? Cache.get("periode") : null;
            const cCfg = typeof Cache !== "undefined" ? Cache.get("absensi_config") : null;
            const cAng = typeof Cache !== "undefined" ? Cache.get("anggota") : null;
            if (Array.isArray(cPeriode)) AbsensiPanitia.pakaiPeriode(cPeriode);
            if (cCfg) AbsensiPanitia.pakaiConfig(cCfg);
            if (Array.isArray(cAng) && cAng.length) AbsensiPanitia.pakaiAnggota(cAng);

            const [pFresh, cfgFresh, angFresh] = await Promise.all([
                getPeriode().catch(() => null),
                typeof getAbsensiConfig === "function" ? getAbsensiConfig().catch(() => null) : Promise.resolve(null),
                getAnggota().catch(() => null),
            ]);
            if (Array.isArray(pFresh)) AbsensiPanitia.pakaiPeriode(pFresh);
            if (cfgFresh !== undefined) AbsensiPanitia.pakaiConfig(cfgFresh);
            if (Array.isArray(angFresh)) AbsensiPanitia.pakaiAnggota(angFresh);

            if (document.getElementById("apAcaraForm")?.classList.contains("open")) {
                AbsensiPanitia.renderFormPicker();
            }
        } catch (err) {
            console.error(err);
        }
    },

    pakaiPeriode(list) {
        AbsensiPanitia.roster.periodeTahun = (list || [])
            .filter((p) => p && p.aktif)
            .map((p) => parseInt(p.tahun, 10))
            .filter(Number.isFinite)
            .sort((a, b) => a - b);
    },

    pakaiConfig(cfg) {
        if (!cfg || typeof cfg !== "object") {
            AbsensiPanitia.roster.tahunAktifCfg = [];
            AbsensiPanitia.roster.tahunDefaultCfg = null;
            return;
        }
        AbsensiPanitia.roster.tahunAktifCfg = Array.isArray(cfg.tahun_aktif)
            ? [...new Set(cfg.tahun_aktif.map((n) => parseInt(n, 10)).filter(Number.isFinite))].sort((a, b) => a - b)
            : [];
        const def = cfg.tahun_default != null ? parseInt(cfg.tahun_default, 10) : NaN;
        AbsensiPanitia.roster.tahunDefaultCfg = Number.isFinite(def) ? def : null;
    },

    tahunAngkatanAktif() {
        const obj = typeof OsisAuth !== "undefined" && OsisAuth.getAngkatanAktifObj ? OsisAuth.getAngkatanAktifObj() : null;
        const t = obj && obj.tahun != null ? parseInt(obj.tahun, 10) : NaN;
        return Number.isFinite(t) ? t : null;
    },

    tahunAktifRoster() {
        if (AbsensiPanitia.roster.tahunAktifCfg.length) {
            return AbsensiPanitia.roster.tahunAktifCfg;
        }
        const angId = typeof DbScope !== "undefined" && DbScope.angkatanId ? DbScope.angkatanId() : null;
        const dariAngkatan = [...new Set(
            (AbsensiPanitia.roster.semua || [])
                .filter((a) => !angId || !a.angkatan_id || Number(a.angkatan_id) === Number(angId))
                .map((a) => a.tahun)
                .filter(Number.isFinite)
        )].sort((a, b) => a - b);
        const globalAktif = AbsensiPanitia.roster.periodeTahun || [];
        if (dariAngkatan.length) {
            const cocok = dariAngkatan.filter((y) => globalAktif.includes(y));
            return cocok.length ? cocok : dariAngkatan;
        }
        const thObj = AbsensiPanitia.tahunAngkatanAktif();
        if (thObj != null) return [thObj];
        return globalAktif;
    },

    pakaiAnggota(list) {
        const temu = new Set();
        const bersih = [];
        (list || []).forEach((a) => {
            const nama = String(a && a.nama ? a.nama : "").trim();
            if (!nama) return;
            const th = parseInt(a.tahun, 10);
            const tahun = Number.isFinite(th) ? th : null;
            const kunci = (tahun ?? "?") + "|" + nama.toLowerCase();
            if (temu.has(kunci)) return;
            temu.add(kunci);
            bersih.push({
                nama,
                tahun,
                jabatan: String(a.jabatan || "").trim(),
                kelas: String(a.kelas || "").trim(),
                angkatan_id: a.angkatan_id ?? null,
            });
        });
        bersih.sort((x, y) => (x.tahun ?? 9999) - (y.tahun ?? 9999) || x.nama.localeCompare(y.nama));
        AbsensiPanitia.roster.semua = bersih;
        AbsensiPanitia.roster.siap = true;
    },

    // ============ FILTER & DATA TAMPIL ============
    bacaFilter() {
        const q = document.getElementById("apFilterQ")?.value || "";
        const tanggal = document.getElementById("apFilterTanggal")?.value || "";
        const status = document.getElementById("apFilterStatus")?.value || "";
        const btnClr = document.getElementById("btnClearApQ");
        if (btnClr) btnClr.style.display = q ? "" : "none";

        AbsensiPanitia.filter.q = q;
        AbsensiPanitia.filter.tanggal = tanggal;
        AbsensiPanitia.filter.status = status;
        try { window.OsisSearch?.sync?.("apTopSearch"); } catch {}
        AbsensiPanitia.pastikanAcaraAktif();
        AbsensiPanitia.render();
    },

    resetFilter() {
        ["apFilterQ", "apFilterTanggal", "apFilterStatus"].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.value = "";
        });
        AbsensiPanitia.filter.sie = "";
        AbsensiPanitia.filter.subtab = "semua";
        try { if (window.Dropdown && Dropdown.segarkanSemua) Dropdown.segarkanSemua(); } catch {}
        AbsensiPanitia.bacaFilter();
    },

    panitiaByAcara(acaraId) {
        return (AbsensiPanitia.panitiaList || []).filter((p) => Number(p.acara_id) === Number(acaraId));
    },

    hitungAcara(acaraId) {
        const rows = AbsensiPanitia.panitiaByAcara(acaraId);
        let hadir = 0, izin = 0, sakit = 0, alpha = 0, belum = 0;
        rows.forEach((r) => {
            if (r.status === "hadir") hadir++;
            else if (r.status === "izin") izin++;
            else if (r.status === "sakit") sakit++;
            else if (r.status === "alpha") alpha++;
            else belum++;
        });
        return {
            rows,
            total: rows.length,
            hadir,
            izin,
            sakit,
            alpha,
            tidak: izin + sakit + alpha,
            belum,
        };
    },

    acaraTersaringRail() {
        const f = AbsensiPanitia.filter;
        const q = f.q.trim();
        return (AbsensiPanitia.acaraList || []).filter((a) => {
            if (f.tanggal && String(a.tanggal) !== String(f.tanggal)) return false;
            if (!q) return true;
            if (AbsensiPanitia.cocokQuery(`${a.nama_acara || ""} ${a.lokasi || ""}`, q)) return true;
            const rows = AbsensiPanitia.panitiaByAcara(a.id);
            return rows.some((p) => AbsensiPanitia.cocokQuery(`${p.nama || ""} ${p.sie || ""}`, q));
        });
    },

    // ============ RENDER UI ============
    setStat(idVal, idSub, angka, suffix, sub) {
        const el = document.getElementById(idVal);
        if (el) {
            el.innerHTML =
                escapeHtml(String(angka)) +
                (suffix ? `<span class="stat-suffix"> ${escapeHtml(suffix)}</span>` : "");
        }
        const subEl = document.getElementById(idSub);
        if (subEl) subEl.textContent = sub || "-";
    },

    render() {
        const railList = AbsensiPanitia.acaraTersaringRail();
        const cntEl = document.getElementById("apAcaraCount");
        if (cntEl) cntEl.textContent = String(railList.length);

        const aktif =
            railList.find((a) => Number(a.id) === Number(AbsensiPanitia.acaraAktifId)) ||
            (railList.length ? railList[0] : null);
        if (aktif && Number(aktif.id) !== Number(AbsensiPanitia.acaraAktifId)) {
            AbsensiPanitia.simpanPilihanAcara(aktif.id);
        }

        // 1. Render Rail Acara
        const railEl = document.getElementById("apAcaraRail");
        if (railEl) {
            if (!railList.length) {
                railEl.innerHTML = `<div class="ap-panel-empty">${
                    AbsensiPanitia.acaraList.length ? "Tidak ada acara sesuai filter." : "Belum ada acara kepanitiaan."
                }</div>`;
            } else {
                railEl.innerHTML = railList
                    .map((a) => {
                        const st = AbsensiPanitia.hitungAcara(a.id);
                        const isAktif = aktif && Number(a.id) === Number(aktif.id);
                        const done = st.total > 0 && st.belum === 0;
                        const sub =
                            AbsensiPanitia.fmtTanggalPendek(a.tanggal) +
                            (a.lokasi ? " · " + a.lokasi : "");
                        return `<button type="button" class="ap-acara-btn${isAktif ? " active" : ""}" data-ap-acara="${a.id}">
                            <span class="ap-acara-txt">
                                <b>${escapeHtml(a.nama_acara || "Acara")}</b>
                                <small>${escapeHtml(sub)}</small>
                            </span>
                            <span class="ap-acara-badge${done ? " done" : ""}">${st.hadir}/${st.total} Ada</span>
                        </button>`;
                    })
                    .join("");
            }
        }

        // 2. Kalau belum ada acara aktif -> render empty state & stat 0
        const wrap = document.getElementById("apMainWrap");
        const siePanel = document.getElementById("apSiePanel");
        const boleh = AbsensiPanitia.bolehKelola();

        if (!aktif) {
            if (siePanel) siePanel.style.display = "none";
            AbsensiPanitia.setStat("statApTotal", "subApTotal", 0, "orang", "belum ada acara");
            AbsensiPanitia.setStat("statApHadir", "subApHadir", 0, "orang", "0% hadir");
            AbsensiPanitia.setStat("statApTidak", "subApTidak", 0, "orang", "0 Izin · 0 Sakit · 0 Alpha");
            AbsensiPanitia.setStat("statApBelum", "subApBelum", 0, "orang", "menunggu acara");
            if (wrap) {
                if (AbsensiPanitia.acaraList.length) {
                    wrap.innerHTML = `<div class="ap-card" style="text-align:center; padding:30px 16px">
                        <i class="fa-solid fa-magnifying-glass" style="font-size:1.6rem; color:var(--red); margin-bottom:8px"></i>
                        <div style="font-weight:900">Tidak ada acara yang cocok dengan filter</div>
                        <p style="font-size:0.8rem; color:var(--gray); margin:5px 0 12px">Coba reset pencarian atau tanggal acara.</p>
                        <button type="button" class="btn btn-white btn-sm" onclick="AbsensiPanitia.resetFilter()"><i class="fa-solid fa-rotate-left"></i> Reset Filter</button>
                    </div>`;
                } else {
                    wrap.innerHTML = `<div class="ap-card" style="text-align:center; padding:34px 18px">
                        <div style="font-size:2.1rem; margin-bottom:8px"><i class="fa-solid fa-users-gear" style="color:var(--red)"></i></div>
                        <b style="font-size:1rem">Belum ada Acara Kepanitiaan</b>
                        <p style="font-size:0.82rem; color:var(--gray); margin:6px auto 14px; max-width:420px">
                            Buat acara baru, tetapkan siapa saja anggota yang jadi panitia di hari itu, lalu ceklis kehadirannya di sini.
                        </p>
                        ${boleh ? `<button type="button" class="btn btn-red btn-sm" data-ap-buat="1"><i class="fa-solid fa-plus"></i> Buat Acara Panitia Pertama</button>` : ""}
                    </div>`;
                }
            }
            return;
        }

        // 3. Statistik Acara Aktif
        const rekap = AbsensiPanitia.hitungAcara(aktif.id);
        const pctHadir = rekap.total > 0 ? Math.round((rekap.hadir / rekap.total) * 100) : 0;
        AbsensiPanitia.setStat("statApTotal", "subApTotal", rekap.total, "orang", aktif.nama_acara || "-");
        AbsensiPanitia.setStat("statApHadir", "subApHadir", rekap.hadir, "orang", `${pctHadir}% dari panitia`);
        AbsensiPanitia.setStat(
            "statApTidak",
            "subApTidak",
            rekap.tidak,
            "orang",
            `${rekap.izin} Izin · ${rekap.sakit} Sakit · ${rekap.alpha} Alpha`
        );
        AbsensiPanitia.setStat(
            "statApBelum",
            "subApBelum",
            rekap.belum,
            "orang",
            rekap.belum === 0 && rekap.total > 0 ? "semua sudah dicek" : "belum diabsen"
        );

        // 4. Panel Rekap per Sie
        const sieMap = new Map();
        let adaSie = false;
        rekap.rows.forEach((r) => {
            const label = String(r.sie || "").trim() || "Tanpa Sie";
            if (String(r.sie || "").trim()) adaSie = true;
            if (!sieMap.has(label)) sieMap.set(label, { hadir: 0, total: 0 });
            const o = sieMap.get(label);
            o.total++;
            if (r.status === "hadir") o.hadir++;
        });
        if (siePanel) {
            if (adaSie && sieMap.size > 0) {
                siePanel.style.display = "";
                const sieListEl = document.getElementById("apSieList");
                if (sieListEl) {
                    sieListEl.innerHTML = [...sieMap.entries()]
                        .sort((a, b) => {
                            if (a[0] === "Tanpa Sie") return 1;
                            if (b[0] === "Tanpa Sie") return -1;
                            return a[0].localeCompare(b[0]);
                        })
                        .map(([lbl, inf]) => {
                            const on = AbsensiPanitia.filter.sie === lbl;
                            return `<button type="button" class="ap-sie-item${on ? " active" : ""}" data-ap-sie="${encodeURIComponent(lbl)}">
                                <b>${escapeHtml(lbl)}</b>
                                <span>${inf.hadir}/${inf.total} Ada</span>
                            </button>`;
                        })
                        .join("");
                }
            } else {
                siePanel.style.display = "none";
            }
        }

        // 5. Filter baris panitia acara ini
        const f = AbsensiPanitia.filter;
        const q = f.q.trim();
        // Kalau q cuma cocok nama acara (bukan filter nama orang), tampilkan semua orang di acara itu
        const qCocokAcaraSaja =
            q &&
            AbsensiPanitia.cocokQuery(`${aktif.nama_acara || ""} ${aktif.lokasi || ""}`, q) &&
            !rekap.rows.some((r) => AbsensiPanitia.cocokQuery(`${r.nama || ""} ${r.sie || ""} ${r.alasan || ""}`, q));

        const tampil = rekap.rows.filter((r) => {
            if (f.status && r.status !== f.status) return false;
            if (f.subtab === "belum" && r.status !== "belum") return false;
            if (f.subtab === "hadir" && r.status !== "hadir") return false;
            if (f.subtab === "tidak" && !["izin", "sakit", "alpha"].includes(r.status)) return false;
            if (f.sie) {
                const lbl = String(r.sie || "").trim() || "Tanpa Sie";
                if (lbl !== f.sie) return false;
            }
            if (q && !qCocokAcaraSaja) {
                if (!AbsensiPanitia.cocokQuery(`${r.nama || ""} ${r.sie || ""} ${r.alasan || ""}`, q)) return false;
            }
            return true;
        });

        if (!wrap) return;
        const pct = (n) => (rekap.total > 0 ? ((n / rekap.total) * 100).toFixed(1) : "0");
        const isEdit = !!(boleh && AbsensiPanitia.view.editMode);
        const forceDetail = !!(f.status || f.sie || (q && !qCocokAcaraSaja));
        const showDetail = !!(AbsensiPanitia.view.detailOpen || isEdit || forceDetail);
        const tidakHadirRows = rekap.rows.filter((r) => ["izin", "sakit", "alpha"].includes(r.status));
        const toggleEditHtml = boleh
            ? `<button type="button" class="ap-edit-toggle${isEdit ? " on" : ""}" role="switch" aria-checked="${isEdit ? "true" : "false"}" data-ap-toggle-edit="1" title="${isEdit ? "Matikan mode edit" : "Nyalakan mode edit ceklis"}">
                <span class="ap-switch-track"><span class="ap-switch-knob"></span></span>
                <span class="ap-switch-lbl">Mode Edit</span>
            </button>`
            : "";

        let bodyHtml = "";
        if (!showDetail) {
            let sumListHtml = "";
            if (tidakHadirRows.length) {
                sumListHtml =
                    `<div class="ap-list">${tidakHadirRows
                        .map((p, idx) => AbsensiPanitia.renderBarisPanitia(p, idx + 1, false))
                        .join("")}</div>` +
                    (rekap.belum > 0
                        ? `<div class="ap-sum-note"><i class="fa-solid fa-hourglass-half"></i> Masih ada <b>${rekap.belum} panitia</b> belum dicek kehadirannya.</div>`
                        : "");
            } else if (rekap.total === 0) {
                sumListHtml = `<div class="ap-panel-empty">Belum ada panitia yang ditetapkan di acara ini.</div>`;
            } else if (rekap.belum === 0) {
                sumListHtml = `<div class="ap-sum-ok"><i class="fa-solid fa-circle-check"></i><span>Semua panitia (<b>${rekap.hadir} orang</b>) hadir!</span></div>`;
            } else {
                sumListHtml = `<div class="ap-panel-empty">Belum ada yang tidak hadir (${rekap.hadir} hadir · ${rekap.belum} belum dicek).</div>`;
            }

            bodyHtml = `
                <div class="ap-list-bar">
                    <div class="ap-sec-lbl">
                        <i class="fa-solid fa-user-xmark"></i> Ringkasan Tidak Hadir
                        <span class="ap-cnt-chip">${tidakHadirRows.length}</span>
                    </div>
                    ${toggleEditHtml ? `<div class="ap-list-bar-r">${toggleEditHtml}</div>` : ""}
                </div>
                ${sumListHtml}
                ${rekap.total > 0 ? `<button type="button" class="btn btn-white ap-detail-btn" data-ap-detail="1">
                    <i class="fa-solid fa-list-ul"></i> Lihat Lebih Detail (${rekap.total} Panitia)
                    <i class="fa-solid fa-chevron-down"></i>
                </button>` : ""}`;
        } else {
            bodyHtml = `
                <div class="ap-list-bar">
                    <div class="ap-list-bar-l">
                        ${!forceDetail ? `<button type="button" class="btn btn-white btn-sm" data-ap-detail="0" title="Kembali ke ringkasan">
                            <i class="fa-solid fa-chevron-left"></i> Ringkasan
                        </button>` : `<div class="ap-sec-lbl"><i class="fa-solid fa-filter"></i> Detail Panitia (${tampil.length}/${rekap.total})</div>`}
                    </div>
                    ${boleh ? `<div class="ap-list-bar-r">
                        ${isEdit && rekap.belum > 0 ? `<button type="button" class="btn btn-white btn-sm" data-ap-sisa-alpha="${aktif.id}" title="Tandai panitia yang belum dicek menjadi Alpha">
                            <i class="fa-solid fa-user-xmark"></i> Sisa = Alpha (${rekap.belum})
                        </button>` : ""}
                        ${toggleEditHtml}
                    </div>` : ""}
                </div>

                <div class="ap-subtabs">
                    <button type="button" class="${f.subtab === "semua" ? "on" : ""}" data-ap-subtab="semua">Semua <small>(${rekap.total})</small></button>
                    <button type="button" class="${f.subtab === "belum" ? "on" : ""}" data-ap-subtab="belum">Belum <small>(${rekap.belum})</small></button>
                    <button type="button" class="${f.subtab === "hadir" ? "on" : ""}" data-ap-subtab="hadir">Hadir <small>(${rekap.hadir})</small></button>
                    <button type="button" class="${f.subtab === "tidak" ? "on" : ""}" data-ap-subtab="tidak">Tidak Hadir <small>(${rekap.tidak})</small></button>
                </div>

                ${tampil.length
                    ? `<div class="ap-list">${tampil.map((p, idx) => AbsensiPanitia.renderBarisPanitia(p, idx + 1, isEdit)).join("")}</div>`
                    : `<div class="ap-panel-empty">Tidak ada panitia yang cocok dengan filter tab/pencarian ini.</div>`
                }`;
        }

        wrap.innerHTML = `<div class="ap-card">
            <div class="ap-event-head">
                <div class="ap-event-title">
                    <h2>${escapeHtml(aktif.nama_acara || "Acara")}</h2>
                    <div class="ap-event-meta">
                        <span><i class="fa-solid fa-calendar-day"></i> ${escapeHtml(AbsensiPanitia.fmtTanggalPanjang(aktif.tanggal))}</span>
                        ${aktif.lokasi ? `<span><i class="fa-solid fa-location-dot"></i> ${escapeHtml(aktif.lokasi)}</span>` : ""}
                        ${aktif.pengunggah ? `<span><i class="fa-solid fa-user-pen"></i> Dibuat oleh ${escapeHtml(aktif.pengunggah)}</span>` : ""}
                    </div>
                </div>
                ${boleh ? `<div class="ap-event-acts">
                    <button type="button" class="btn btn-white btn-sm" data-ap-edit="${aktif.id}">
                        <i class="fa-solid fa-user-pen"></i> Edit Panitia
                    </button>
                    <button type="button" class="btn btn-red btn-sm" data-ap-hapus="${aktif.id}" title="Hapus acara ini">
                        <i class="fa-solid fa-trash-can"></i> Hapus
                    </button>
                </div>` : ""}
            </div>
            ${aktif.catatan ? `<div class="ap-event-note"><i class="fa-solid fa-circle-info"></i><span>${escapeHtml(aktif.catatan)}</span></div>` : ""}

            <div class="ap-progress-wrap">
                <div class="ap-progress-top">
                    <span>Progres: <b>${rekap.hadir} / ${rekap.total} Hadir (${pctHadir}%)</b></span>
                    <div class="ap-progress-badges">
                        ${f.sie ? `<button type="button" class="ap-tag sie" data-ap-clearsie="1" style="cursor:pointer" title="Hapus filter Sie">${escapeHtml(f.sie)} <i class="fa-solid fa-xmark"></i></button>` : ""}
                        <span class="ap-tag">${rekap.belum} Belum</span>
                        ${rekap.izin ? `<span class="ap-tag">${rekap.izin} Izin</span>` : ""}
                        ${rekap.sakit ? `<span class="ap-tag">${rekap.sakit} Sakit</span>` : ""}
                        ${rekap.alpha ? `<span class="ap-tag">${rekap.alpha} Alpha</span>` : ""}
                    </div>
                </div>
                <div class="ap-ratio-bar">
                    ${rekap.hadir ? `<span class="ap-seg hadir" style="width:${pct(rekap.hadir)}%"></span>` : ""}
                    ${rekap.izin ? `<span class="ap-seg izin" style="width:${pct(rekap.izin)}%"></span>` : ""}
                    ${rekap.sakit ? `<span class="ap-seg sakit" style="width:${pct(rekap.sakit)}%"></span>` : ""}
                    ${rekap.alpha ? `<span class="ap-seg alpha" style="width:${pct(rekap.alpha)}%"></span>` : ""}
                </div>
            </div>

            ${bodyHtml}
        </div>`;
    },

    renderBarisPanitia(p, no, isEdit) {
        const st = AbsensiPanitia.STATUS_VALID.includes(p.status) ? p.status : "belum";

        // Mode lihat / ringkasan: nama + sie + keterangan + status badge saja
        if (!isEdit) {
            return `<div class="ap-row is-view st-${st}">
                <div class="ap-row-left">
                    <span class="ap-num">${no}</span>
                    <div class="ap-info">
                        <div class="ap-nama-line">
                            <span class="ap-nama">${escapeHtml(p.nama || "-")}</span>
                            ${p.sie ? `<span class="ap-tag sie">${escapeHtml(p.sie)}</span>` : ""}
                        </div>
                        ${p.alasan ? `<div class="ap-alasan-txt"><i class="fa-solid fa-comment-dots"></i> <span>${escapeHtml(p.alasan)}</span></div>` : ""}
                    </div>
                </div>
                <span class="ap-st-pill ${st}">${escapeHtml(AbsensiPanitia.labelStatus(st))}</span>
            </div>`;
        }

        const busy = AbsensiPanitia._busyIds.has(Number(p.id)) || AbsensiPanitia._bulkBusy;
        const dis = busy ? " disabled" : "";
        const tipToggle = (target) =>
            st === target ? "Ketuk lagi untuk batal ke Belum" : "Tandai " + AbsensiPanitia.labelStatus(target);

        return `<div class="ap-row st-${st}">
            <div class="ap-row-left">
                <span class="ap-num">${no}</span>
                <div class="ap-info">
                    <div class="ap-nama-line">
                        <span class="ap-nama">${escapeHtml(p.nama || "-")}</span>
                        ${p.sie ? `<span class="ap-tag sie">${escapeHtml(p.sie)}</span>` : ""}
                        ${p.tahun ? `<span class="ap-tag">${escapeHtml(String(p.tahun))}</span>` : `<span class="ap-tag custom">Bebas</span>`}
                    </div>
                    ${p.alasan ? `<div class="ap-alasan-txt"><i class="fa-solid fa-comment-dots"></i> <span>${escapeHtml(p.alasan)}</span></div>` : ""}
                </div>
            </div>
            <div class="ap-btns">
                <button type="button" class="ap-tap hadir${st === "hadir" ? " on" : ""}" data-ap-id="${p.id}" data-ap-tap="hadir" title="${escapeHtml(tipToggle("hadir"))}"${dis}>
                    <i class="fa-solid fa-check"></i> Hadir
                </button>
                <button type="button" class="ap-tap izin${st === "izin" ? " on" : ""}" data-ap-id="${p.id}" data-ap-tap="izin" title="${escapeHtml(tipToggle("izin"))}"${dis}>
                    Izin
                </button>
                <button type="button" class="ap-tap sakit${st === "sakit" ? " on" : ""}" data-ap-id="${p.id}" data-ap-tap="sakit" title="${escapeHtml(tipToggle("sakit"))}"${dis}>
                    Sakit
                </button>
                <button type="button" class="ap-tap alpha${st === "alpha" ? " on" : ""}" data-ap-id="${p.id}" data-ap-tap="alpha" title="${escapeHtml(tipToggle("alpha"))}"${dis}>
                    Alpha
                </button>
                <button type="button" class="ap-tap note${p.alasan ? " has-note" : ""}" data-ap-note="${p.id}" title="${p.alasan ? "Ubah keterangan" : "Tambah keterangan / alasan"}"${dis}>
                    <i class="fa-solid fa-comment-dots"></i>
                </button>
            </div>
        </div>`;
    },

    // ============ AKSI CEK KEHADIRAN PANITIA ============
    async tapStatus(panitiaId, klikStatus) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("absensi")) return;
        if (AbsensiPanitia._busyIds.has(panitiaId) || AbsensiPanitia._bulkBusy) return;

        const row = (AbsensiPanitia.panitiaList || []).find((x) => Number(x.id) === Number(panitiaId));
        if (!row) return;

        const prevStatus = row.status;
        const prevAlasan = row.alasan || "";
        // Ketuk tombol yang sudah aktif -> batal ke 'belum'
        const nextStatus = prevStatus === klikStatus ? "belum" : klikStatus;
        const nextAlasan = nextStatus === "belum" ? "" : prevAlasan;

        AbsensiPanitia._busyIds.add(panitiaId);
        row.status = nextStatus;
        row.alasan = nextAlasan;
        AbsensiPanitia.render();

        try {
            await setStatusAbsensiPanitia(u.id, panitiaId, nextStatus, nextAlasan);
            if (typeof Cache !== "undefined") Cache.set("absensi_panitia", AbsensiPanitia.panitiaList);
        } catch (err) {
            console.error(err);
            row.status = prevStatus;
            row.alasan = prevAlasan;
            showToast("Gagal simpan status: " + AbsensiPanitia.pesanDb(err.message), "error");
        } finally {
            AbsensiPanitia._busyIds.delete(panitiaId);
            AbsensiPanitia.render();
        }
    },

    bukaAlasan(panitiaId) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("absensi")) return;

        const row = (AbsensiPanitia.panitiaList || []).find((x) => Number(x.id) === Number(panitiaId));
        if (!row) return;

        AbsensiPanitia.alasanModal.panitiaId = row.id;
        const nmEl = document.getElementById("apAlasanNama");
        if (nmEl) nmEl.textContent = row.nama || "Keterangan Panitia";
        const sel = document.getElementById("apAlasanStatus");
        if (sel) {
            sel.value = row.status === "belum" ? "izin" : row.status;
            try { if (window.Dropdown && Dropdown.segarkanSemua) Dropdown.segarkanSemua(); } catch {}
        }
        const inp = document.getElementById("apAlasanInput");
        if (inp) inp.value = row.alasan || "";

        document.getElementById("apAlasanModal")?.classList.add("open");
        document.body.style.overflow = "hidden";
        setTimeout(() => inp?.focus(), 60);
    },

    tutupAlasan() {
        document.getElementById("apAlasanModal")?.classList.remove("open");
        AbsensiPanitia.alasanModal.panitiaId = null;
        AbsensiPanitia.pulihkanScroll();
    },

    async simpanAlasan() {
        if (AbsensiPanitia.alasanModal.saving) return;
        const pid = AbsensiPanitia.alasanModal.panitiaId;
        if (!pid) return;
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("absensi")) return;

        const row = (AbsensiPanitia.panitiaList || []).find((x) => Number(x.id) === Number(pid));
        if (!row) return;

        const st = document.getElementById("apAlasanStatus")?.value || "izin";
        const alasan = st === "belum" ? "" : (document.getElementById("apAlasanInput")?.value || "").trim().slice(0, 200);

        AbsensiPanitia.alasanModal.saving = true;
        const btn = document.getElementById("btnSimpanApAlasan");
        const htmlLama = btn ? btn.innerHTML : "";
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
        }
        try {
            await setStatusAbsensiPanitia(u.id, pid, st, alasan);
            row.status = st;
            row.alasan = alasan;
            if (typeof Cache !== "undefined") Cache.set("absensi_panitia", AbsensiPanitia.panitiaList);
            AbsensiPanitia.tutupAlasan();
            AbsensiPanitia.render();
            showToast("Status & keterangan disimpan.", "success");
        } catch (err) {
            console.error(err);
            showToast("Gagal simpan: " + AbsensiPanitia.pesanDb(err.message), "error");
        } finally {
            AbsensiPanitia.alasanModal.saving = false;
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = htmlLama || '<i class="fa-solid fa-check"></i> Simpan';
            }
        }
    },

    async aksiMassal(acaraId) {
        if (AbsensiPanitia._bulkBusy) return;
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("absensi")) return;

        const acara = (AbsensiPanitia.acaraList || []).find((a) => Number(a.id) === Number(acaraId));
        if (!acara) return;
        const rekap = AbsensiPanitia.hitungAcara(acaraId);
        if (!rekap.belum) return;

        const pesan = `Tandai <b>${rekap.belum} panitia</b> yang belum dicek pada <b>${escapeHtml(acara.nama_acara)}</b> menjadi <b>Alpha</b>?`;
        const yakin = await showPopup(pesan, "confirm");
        if (!yakin) return;

        AbsensiPanitia._bulkBusy = true;
        AbsensiPanitia.render();
        try {
            await setSemuaAbsensiPanitia(u.id, acaraId, "sisa_belum", "alpha");
            (AbsensiPanitia.panitiaList || []).forEach((r) => {
                if (Number(r.acara_id) !== Number(acaraId)) return;
                if (r.status === "belum") r.status = "alpha";
            });
            if (typeof Cache !== "undefined") Cache.set("absensi_panitia", AbsensiPanitia.panitiaList);
            showToast("Panitia yang belum dicek ditandai Alpha.", "success");
        } catch (err) {
            console.error(err);
            showToast("Gagal memperbarui: " + AbsensiPanitia.pesanDb(err.message), "error");
            await AbsensiPanitia.segarkan(true);
        } finally {
            AbsensiPanitia._bulkBusy = false;
            AbsensiPanitia.render();
        }
    },

    // ============ FORM BUAT / EDIT ACARA & TETAPKAN PANITIA ============
    isiDropdownSalin(kecualiId) {
        const wrap = document.getElementById("apSalinWrap");
        const sel = document.getElementById("apSalinSelect");
        if (!wrap || !sel) return;
        const kandidat = (AbsensiPanitia.acaraList || []).filter((a) => Number(a.id) !== Number(kecualiId || 0));
        if (!kandidat.length) {
            wrap.style.display = "none";
            return;
        }
        wrap.style.display = "";
        sel.innerHTML =
            `<option value="">— Pilih acara sebelumnya —</option>` +
            kandidat
                .map((a) => {
                    const jml = AbsensiPanitia.panitiaByAcara(a.id).length;
                    return `<option value="${a.id}">${escapeHtml(a.nama_acara)} (${jml} org)</option>`;
                })
                .join("");
        sel.value = "";
        try { if (window.Dropdown && Dropdown.segarkanSemua) Dropdown.segarkanSemua(); } catch {}
    },

    bukaForm() {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("absensi")) return;

        AbsensiPanitia.form.editId = null;
        AbsensiPanitia.form.q = "";
        AbsensiPanitia.form.tahunFokus = 0;
        AbsensiPanitia.form.dipilih = [];

        const titleEl = document.getElementById("apFormTitle");
        if (titleEl) titleEl.textContent = "Buat Acara Panitia";
        document.getElementById("apFormNama").value = "";
        document.getElementById("apFormTanggal").value =
            AbsensiPanitia.filter.tanggal || AbsensiPanitia.hariIni();
        document.getElementById("apFormLokasi").value = "";
        document.getElementById("apFormCatatan").value = "";
        document.getElementById("apRosterSearch").value = "";

        // Pulihkan draft form bila ada
        try {
            const d = typeof FormPersist !== "undefined" ? FormPersist.load("apAcaraForm") : null;
            if (d && (d.apFormNama || d.apFormLokasi || d.apFormCatatan || (Array.isArray(d.dipilih) && d.dipilih.length))) {
                if (typeof d.apFormNama === "string") document.getElementById("apFormNama").value = d.apFormNama;
                if (d.apFormTanggal) document.getElementById("apFormTanggal").value = d.apFormTanggal;
                if (typeof d.apFormLokasi === "string") document.getElementById("apFormLokasi").value = d.apFormLokasi;
                if (typeof d.apFormCatatan === "string") document.getElementById("apFormCatatan").value = d.apFormCatatan;
                if (Array.isArray(d.dipilih)) {
                    AbsensiPanitia.form.dipilih = d.dipilih
                        .filter((x) => x && String(x.nama || "").trim())
                        .map((x) => ({
                            nama: String(x.nama).trim(),
                            tahun: x.tahun != null && Number.isFinite(Number(x.tahun)) ? Number(x.tahun) : null,
                            sie: String(x.sie || ""),
                        }));
                }
            }
        } catch {}

        AbsensiPanitia.isiDropdownSalin(null);
        AbsensiPanitia.renderFormPicker();
        AbsensiPanitia.renderSelectedRows();

        document.getElementById("apAcaraForm")?.classList.add("open");
        document.body.style.overflow = "hidden";
        if (!AbsensiPanitia.roster.siap) AbsensiPanitia.muatRoster().catch(() => {});
    },

    editAcara(acaraId) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("absensi")) return;

        const acara = (AbsensiPanitia.acaraList || []).find((a) => Number(a.id) === Number(acaraId));
        if (!acara) return;

        AbsensiPanitia.form.editId = acara.id;
        AbsensiPanitia.form.q = "";
        AbsensiPanitia.form.tahunFokus = 0;
        AbsensiPanitia.form.dipilih = AbsensiPanitia.panitiaByAcara(acara.id).map((p) => ({
            nama: p.nama || "",
            tahun: p.tahun != null ? Number(p.tahun) : null,
            sie: p.sie || "",
        }));

        const titleEl = document.getElementById("apFormTitle");
        if (titleEl) titleEl.textContent = "Edit Acara & Daftar Panitia";
        document.getElementById("apFormNama").value = acara.nama_acara || "";
        document.getElementById("apFormTanggal").value = acara.tanggal || "";
        document.getElementById("apFormLokasi").value = acara.lokasi || "";
        document.getElementById("apFormCatatan").value = acara.catatan || "";
        document.getElementById("apRosterSearch").value = "";

        AbsensiPanitia.isiDropdownSalin(acara.id);
        AbsensiPanitia.renderFormPicker();
        AbsensiPanitia.renderSelectedRows();

        document.getElementById("apAcaraForm")?.classList.add("open");
        document.body.style.overflow = "hidden";
        if (!AbsensiPanitia.roster.siap) AbsensiPanitia.muatRoster().catch(() => {});
    },

    tutupForm() {
        document.getElementById("apAcaraForm")?.classList.remove("open");
        AbsensiPanitia.form.editId = null;
        AbsensiPanitia.pulihkanScroll();
    },

    rosterTersediaForm() {
        const thAktif = AbsensiPanitia.tahunAktifRoster();
        const fokus = AbsensiPanitia.form.tahunFokus;
        const q = AbsensiPanitia.form.q || "";
        const sudahSet = new Set(AbsensiPanitia.form.dipilih.map((x) => AbsensiPanitia.norm(x.nama)));

        return (AbsensiPanitia.roster.semua || []).filter((a) => {
            if (sudahSet.has(AbsensiPanitia.norm(a.nama))) return false;
            if (thAktif.length && a.tahun != null && !thAktif.includes(a.tahun)) return false;
            if (fokus > 0 && a.tahun !== fokus) return false;
            if (q && !AbsensiPanitia.cocokQuery(`${a.nama} ${a.jabatan || ""} ${a.kelas || ""}`, q)) return false;
            return true;
        });
    },

    renderFormPicker() {
        const thAktif = AbsensiPanitia.tahunAktifRoster();
        if (AbsensiPanitia.form.tahunFokus > 0 && !thAktif.includes(AbsensiPanitia.form.tahunFokus)) {
            AbsensiPanitia.form.tahunFokus = 0;
        }

        const tabsEl = document.getElementById("apFormTahunTabs");
        if (tabsEl) {
            if (thAktif.length > 1) {
                tabsEl.innerHTML =
                    `<button type="button" class="${AbsensiPanitia.form.tahunFokus === 0 ? "on" : ""}" data-ap-ftahun="0">Semua (${thAktif.join("/")})</button>` +
                    thAktif
                        .map(
                            (y) =>
                                `<button type="button" class="${AbsensiPanitia.form.tahunFokus === y ? "on" : ""}" data-ap-ftahun="${y}">Periode ${y}</button>`
                        )
                        .join("");
            } else {
                tabsEl.innerHTML = "";
            }
        }

        const tersedia = AbsensiPanitia.rosterTersediaForm();
        const cntEl = document.getElementById("apRosterTersediaCount");
        if (cntEl) cntEl.textContent = String(tersedia.length);

        const box = document.getElementById("apRosterBelum");
        if (!box) return;

        const qRaw = String(AbsensiPanitia.form.q || "").trim();
        const sudahSet = new Set(AbsensiPanitia.form.dipilih.map((x) => AbsensiPanitia.norm(x.nama)));
        const parsedCustom = AbsensiPanitia.parseNamaBebas(qRaw);
        const kandidatCustom = parsedCustom.filter((n) => !sudahSet.has(AbsensiPanitia.norm(n)));
        const cocokPersisRoster =
            kandidatCustom.length === 1 &&
            tersedia.some((a) => AbsensiPanitia.norm(a.nama) === AbsensiPanitia.norm(kandidatCustom[0]));
        const bisaQuickCustom = kandidatCustom.length > 0 && !cocokPersisRoster;
        const customLabel =
            kandidatCustom.length > 1
                ? `Tambah ${kandidatCustom.length} nama bebas: ${escapeHtml(kandidatCustom.slice(0, 3).join(", "))}${kandidatCustom.length > 3 ? ", ..." : ""}`
                : `Tambah "${escapeHtml(kandidatCustom[0] || "")}" sebagai nama bebas`;
        const customBtnHtml = bisaQuickCustom
            ? `<button type="button" class="ap-pick-btn ap-pick-custom" data-ap-pick-custom="1">
                <i class="fa-solid fa-user-plus" style="color:var(--red); font-size:0.74rem"></i>
                <span>${customLabel}</span>
                <small>${kandidatCustom.length > 1 ? "Multi" : "Bebas"}</small>
            </button>`
            : "";

        if (!tersedia.length) {
            box.innerHTML =
                customBtnHtml +
                `<div class="ap-panel-empty">${
                    AbsensiPanitia.roster.siap
                        ? qRaw
                            ? bisaQuickCustom
                                ? "Tidak ada di data anggota OSIS. Klik tombol di atas atau tekan Enter untuk tambah bebas."
                                : "Nama tersebut sudah ada di daftar panitia."
                            : "Semua anggota pada filter ini sudah masuk daftar panitia. Ketik nama siapa saja di kolom atas untuk tambah bebas."
                        : "Memuat daftar pengurus..."
                }</div>`;
            return;
        }

        const perTahun = new Map();
        tersedia.forEach((a) => {
            const k = a.tahun != null ? a.tahun : "?";
            if (!perTahun.has(k)) perTahun.set(k, []);
            perTahun.get(k).push(a);
        });

        box.innerHTML =
            [...perTahun.entries()]
                .sort((a, b) => (a[0] === "?" ? 9999 : a[0]) - (b[0] === "?" ? 9999 : b[0]))
                .map(
                    ([th, items]) =>
                        `<div class="ap-tahun-sep"><i class="fa-solid fa-calendar"></i> ${escapeHtml(th === "?" ? "Tanpa Tahun" : "Periode " + th)}<span class="cnt">${items.length}</span></div>` +
                        items
                            .map(
                                (a) =>
                                    `<button type="button" class="ap-pick-btn" data-ap-pick="${encodeURIComponent(a.nama)}" data-ap-tahun="${a.tahun ?? ""}">
                                        <i class="fa-solid fa-plus" style="color:var(--red); font-size:0.72rem"></i>
                                        <span>${escapeHtml(a.nama)}</span>
                                        ${a.jabatan || a.kelas ? `<small>${escapeHtml([a.jabatan, a.kelas].filter(Boolean).join(" · "))}</small>` : ""}
                                    </button>`
                            )
                            .join("")
                )
                .join("") + customBtnHtml;
    },

    renderSelectedRows() {
        const list = AbsensiPanitia.form.dipilih || [];
        const cntEl = document.getElementById("apPilihCount");
        if (cntEl) cntEl.textContent = String(list.length);
        const btnClr = document.getElementById("btnKosongkanPanitia");
        if (btnClr) btnClr.style.display = list.length ? "" : "none";

        const box = document.getElementById("apPanitiaRows");
        if (!box) return;
        if (!list.length) {
            box.innerHTML = `<div class="ap-panel-empty">Belum ada panitia dipilih. Pilih dari data anggota atau ketik nama bebas.</div>`;
            return;
        }

        box.innerHTML = list
            .map(
                (x, idx) => `<div class="ap-sel-row">
                    <div class="ap-sel-name">
                        <small>${idx + 1}</small>
                        <span title="${escapeHtml(x.nama)}">${escapeHtml(x.nama)}</span>
                        ${x.tahun ? `<small>${escapeHtml(String(x.tahun))}</small>` : `<small class="is-custom">Bebas</small>`}
                    </div>
                    <input
                        type="text"
                        class="admin-input ap-sel-sie"
                        data-ap-sie-inp="${encodeURIComponent(AbsensiPanitia.norm(x.nama))}"
                        value="${escapeHtml(x.sie || "")}"
                        placeholder="Sie / tugas (opsional)"
                        maxlength="60"
                    />
                    <button type="button" class="ap-sel-rm" data-ap-rm="${encodeURIComponent(AbsensiPanitia.norm(x.nama))}" title="Hapus dari panitia">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>`
            )
            .join("");
    },

    tambahKePilihan(nama, tahun, sie = "") {
        nama = String(nama || "").trim().slice(0, 80);
        if (!nama) return false;
        const k = AbsensiPanitia.norm(nama);
        if (AbsensiPanitia.form.dipilih.some((x) => AbsensiPanitia.norm(x.nama) === k)) {
            showToast(nama + " sudah ada di daftar panitia.", "info");
            return false;
        }
        AbsensiPanitia.form.dipilih.push({
            nama,
            tahun: tahun != null && Number.isFinite(Number(tahun)) ? Number(tahun) : null,
            sie: String(sie || "").trim().slice(0, 60),
        });
        AbsensiPanitia.renderSelectedRows();
        AbsensiPanitia.renderFormPicker();
        if (typeof FormPersist !== "undefined") FormPersist.touch("apAcaraForm");
        return true;
    },

    pilihSemuaTersaring() {
        const tersedia = AbsensiPanitia.rosterTersediaForm();
        if (!tersedia.length) {
            showToast("Tidak ada anggota tersedia untuk ditambahkan.", "info");
            return;
        }
        tersedia.forEach((a) => {
            AbsensiPanitia.form.dipilih.push({
                nama: a.nama,
                tahun: a.tahun,
                sie: "",
            });
        });
        AbsensiPanitia.renderSelectedRows();
        AbsensiPanitia.renderFormPicker();
        if (typeof FormPersist !== "undefined") FormPersist.touch("apAcaraForm");
        showToast(`${tersedia.length} anggota ditambahkan ke panitia.`, "success");
    },

    tambahNamaManual(namaOverride) {
        const inp = document.getElementById("apRosterSearch");
        const raw = namaOverride != null ? String(namaOverride) : String(inp?.value || "");
        const parsed = AbsensiPanitia.parseNamaBebas(raw);
        if (!parsed.length) {
            showToast("Ketik nama dulu untuk tambah bebas.", "error");
            inp?.focus();
            return;
        }
        const sudah = new Set(AbsensiPanitia.form.dipilih.map((x) => AbsensiPanitia.norm(x.nama)));
        const ditambah = [];
        let skip = 0;
        parsed.forEach((nama) => {
            const k = AbsensiPanitia.norm(nama);
            if (sudah.has(k)) {
                skip++;
                return;
            }
            sudah.add(k);
            AbsensiPanitia.form.dipilih.push({ nama, tahun: null, sie: "" });
            ditambah.push(nama);
        });
        if (inp) {
            inp.value = "";
            inp.focus();
        }
        AbsensiPanitia.form.q = "";
        AbsensiPanitia.renderSelectedRows();
        AbsensiPanitia.renderFormPicker();
        if (ditambah.length) {
            if (typeof FormPersist !== "undefined") FormPersist.touch("apAcaraForm");
            showToast(
                ditambah.length === 1
                    ? `${ditambah[0]} ditambahkan sebagai nama bebas.${skip ? ` (${skip} sudah ada)` : ""}`
                    : `${ditambah.length} nama bebas ditambahkan.${skip ? ` (${skip} sudah ada)` : ""}`,
                "success"
            );
        } else {
            showToast("Nama tersebut sudah ada di daftar panitia.", "info");
        }
    },

    salinDariAcaraLain() {
        const sel = document.getElementById("apSalinSelect");
        const srcId = Number(sel?.value || 0);
        if (!srcId) {
            showToast("Pilih acara sumber yang mau disalin dulu.", "error");
            return;
        }
        const rows = AbsensiPanitia.panitiaByAcara(srcId);
        if (!rows.length) {
            showToast("Acara tersebut belum punya daftar panitia.", "error");
            return;
        }
        const sudah = new Set(AbsensiPanitia.form.dipilih.map((x) => AbsensiPanitia.norm(x.nama)));
        let masuk = 0;
        rows.forEach((r) => {
            const k = AbsensiPanitia.norm(r.nama);
            if (!k || sudah.has(k)) return;
            sudah.add(k);
            AbsensiPanitia.form.dipilih.push({
                nama: r.nama,
                tahun: r.tahun != null ? Number(r.tahun) : null,
                sie: r.sie || "",
            });
            masuk++;
        });
        AbsensiPanitia.renderSelectedRows();
        AbsensiPanitia.renderFormPicker();
        if (typeof FormPersist !== "undefined") FormPersist.touch("apAcaraForm");
        showToast(masuk ? `${masuk} panitia berhasil disalin.` : "Semua panitia dari acara itu sudah terpilih.", "success");
    },

    async simpanAcara() {
        if (AbsensiPanitia.form.saving) return;
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("absensi")) return;

        const nama_acara = (document.getElementById("apFormNama")?.value || "").trim();
        const tanggal = document.getElementById("apFormTanggal")?.value || "";
        const lokasi = (document.getElementById("apFormLokasi")?.value || "").trim();
        const catatan = (document.getElementById("apFormCatatan")?.value || "").trim();

        if (!nama_acara) {
            showToast("Nama acara wajib diisi.", "error");
            document.getElementById("apFormNama")?.focus();
            return;
        }
        if (!tanggal) {
            showToast("Tanggal acara wajib diisi.", "error");
            document.getElementById("apFormTanggal")?.focus();
            return;
        }
        if (!AbsensiPanitia.form.dipilih.length) {
            showToast("Tambahkan minimal 1 orang panitia (dari data anggota atau nama bebas).", "error");
            return;
        }

        const panitia = AbsensiPanitia.form.dipilih.map((x) => ({
            nama: String(x.nama || "").trim(),
            tahun: x.tahun != null ? x.tahun : null,
            sie: String(x.sie || "").trim(),
        }));

        AbsensiPanitia.form.saving = true;
        const btn = document.getElementById("btnSimpanApAcara");
        const htmlLama = btn ? btn.innerHTML : "";
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
        }
        try {
            const editId = AbsensiPanitia.form.editId;
            if (editId) {
                await updateAbsensiAcara(u.id, editId, { nama_acara, tanggal, lokasi, catatan, panitia });
                AbsensiPanitia.simpanPilihanAcara(editId);
                showToast("Acara & daftar panitia diperbarui!", "success");
                if (typeof catatAksi === "function") {
                    catatAksi("update_absensi_acara", `${nama_acara} (${panitia.length} panitia)`);
                }
            } else {
                const newId = await buatAbsensiAcara(u.id, { nama_acara, tanggal, lokasi, catatan, panitia });
                AbsensiPanitia.simpanPilihanAcara(newId);
                if (typeof FormPersist !== "undefined") FormPersist.clear("apAcaraForm");
                showToast("Acara panitia dibuat! Silakan cek kehadirannya.", "success");
                if (typeof catatAksi === "function") {
                    catatAksi("buat_absensi_acara", `${nama_acara} (${panitia.length} panitia)`);
                }
            }
            AbsensiPanitia.tutupForm();
            await AbsensiPanitia.segarkan(false);
        } catch (err) {
            console.error(err);
            showToast("Gagal simpan: " + AbsensiPanitia.pesanDb(err.message), "error");
        } finally {
            AbsensiPanitia.form.saving = false;
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = htmlLama || '<i class="fa-solid fa-floppy-disk"></i> Simpan Acara &amp; Panitia';
            }
        }
    },

    async hapusAcara(acaraId) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("absensi")) return;

        const acara = (AbsensiPanitia.acaraList || []).find((a) => Number(a.id) === Number(acaraId));
        if (!acara) return;
        const jml = AbsensiPanitia.panitiaByAcara(acaraId).length;

        const yakin = await showPopup(
            `Hapus acara kepanitiaan <b>${escapeHtml(acara.nama_acara)}</b> (${escapeHtml(AbsensiPanitia.fmtTanggalPendek(acara.tanggal))}) beserta <b>${jml} data absen panitia</b>?`,
            "confirm"
        );
        if (!yakin) return;

        try {
            await hapusAbsensiAcara(u.id, acaraId);
            if (Number(AbsensiPanitia.acaraAktifId) === Number(acaraId)) {
                AbsensiPanitia.simpanPilihanAcara(null);
            }
            if (typeof catatAksi === "function") {
                catatAksi("hapus_absensi_acara", acara.nama_acara || String(acaraId));
            }
            showToast("Acara kepanitiaan dihapus.", "success");
            await AbsensiPanitia.segarkan(false);
        } catch (err) {
            console.error(err);
            showToast("Gagal hapus: " + AbsensiPanitia.pesanDb(err.message), "error");
        }
    },

    pesanDb(raw) {
        const s = String(raw || "").trim();
        if (/does not exist|schema cache|42883|42P01|PGRST202|PGRST205/i.test(s)) {
            return "Tabel/fungsi DB belum terpasang — jalankan SQL migrasi-absensi-panitia.sql dulu.";
        }
        const m = s.match(/^Gagal simpan \((-\d+|ERR_[A-Z_]+)\)$/i);
        const k = m ? m[1] : s;
        const map = {
            "-1": "tidak ada akses",
            "-2": "tanggal acara wajib diisi",
            "-3": "nama acara wajib diisi",
            "-4": "minimal pilih 1 panitia",
            ERR_NO_AUTH: "tidak ada akses",
            ERR_NOT_FOUND: "data acara/panitia tidak ditemukan",
            ERR_NO_TANGGAL: "tanggal acara wajib diisi",
            ERR_NO_ACARA: "nama acara wajib diisi",
            ERR_NO_PANITIA: "minimal pilih 1 panitia",
            ERR_STATUS: "status kehadiran tidak valid",
            ERR_MODE: "mode pembaruan tidak valid",
        };
        return map[k] || s;
    },
};

window.AbsensiPanitia = AbsensiPanitia;
document.addEventListener("DOMContentLoaded", () => AbsensiPanitia.init());
