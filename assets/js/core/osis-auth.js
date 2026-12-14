// =========================================================================
// AUTH — login 2 tipe: OSIS (hak penuh) / BIASA (publik terdaftar, tanpa hak).
// Keduanya via Supabase Auth (JWT = sumber kebenaran); baris user dipetakan
// via kolom auth_id (osis_users / biasa_users). localStorage.osis_user hanya
// CACHE (offline + cepat) dan disinkronkan tiap halaman dimuat (syncAuth):
// session hilang -> cache dibuang, session ada tapi cache kosong/basi ->
// diambil ulang dari server.
// Guest nickname (mode "guest"/"tamu") = LEGACY yang sudah dihapus: cache-nya
// dibuang paksa di syncAuth biar pemiliknya daftar/masuk ulang.
// =========================================================================

const OsisAuth = {
    KEY: "osis_user",
    AKSES_KEY: "osis_akses",
    SIMULASI_KEY: "osis_simulasi",
    ANGKATAN_AKTIF_KEY: "osis_angkatan_aktif",
    ANGKATAN_LIST_KEY: "osis_angkatan_list",

    SIM_HAL_OSIS: [
        ["anggota", "Anggota"],
        ["absensi", "Absensi"],
        ["tabungan", "Tabungan"],
        ["uang-kas", "Uang Kas"],
        ["keuangan", "Keuangan"],
        ["kalender", "Kalender"],
        ["agenda", "Agenda"],
        ["dokumen", "Dokumen"],
        ["poster", "Poster"],
        ["informasi", "Informasi"],
        ["notulensi", "Notulensi"],
        ["program", "Program"],
        ["wawancara", "Wawancara"],
        ["tes", "Tes & Kuis"],
        ["changelog", "Changelog"],
    ],
    SIM_HAL_WEB: [
        ["galeri", "Galeri"],
        ["prestasi", "Prestasi"],
        ["kegiatan", "Kegiatan"],
        ["aspirasi", "Aspirasi"],
        ["lagu", "Lagu"],
        ["polling", "Polling"],
        ["site", "Site/Edit"],
    ],

    getUser() {
        try { return JSON.parse(localStorage.getItem(OsisAuth.KEY) || "null"); }
        catch { return null; }
    },

    // Akses asli dari server/localStorage (tanpa override simulasi).
    getAksesAsli() {
        try { return JSON.parse(localStorage.getItem(OsisAuth.AKSES_KEY) || "null"); }
        catch { return null; }
    },

    isSuperAsli() {
        const u = OsisAuth.getUser();
        const a = OsisAuth.getAksesAsli();
        return !!(u && u.mode === "osis" && a && a.super);
    },

    getSimulasi() {
        try {
            const raw = sessionStorage.getItem(OsisAuth.SIMULASI_KEY);
            if (!raw) return null;
            if (!OsisAuth.isSuperAsli()) {
                if (OsisAuth.getAksesAsli()) sessionStorage.removeItem(OsisAuth.SIMULASI_KEY);
                return null;
            }
            const s = JSON.parse(raw);
            return (s && s.aktif) ? s : null;
        } catch {
            return null;
        }
    },

    isSimulasi() {
        return !!OsisAuth.getSimulasi();
    },

    // Cache hak kendali per halaman {halaman:[], sekbid_id, sekbid_nama, super, angkatan_id, angkatan, lintas_angkatan}.
    // null = belum dimuat -> dianggap TIDAK BOLEH kendali (fail closed).
    getAkses() {
        const a = OsisAuth.getAksesAsli();
        if (!a) return null;
        const sim = OsisAuth.getSimulasi();
        if (!sim) return a;
        const custom = sim.mode === "custom";
        const hal = custom && Array.isArray(sim.halaman) ? sim.halaman : [];
        const sbId = custom && sim.sekbid_id ? Number(sim.sekbid_id) : null;
        const sbNama = sbId ? String(sim.sekbid_nama || ("Sekbid " + sbId)) : null;
        return {
            ...a,
            super: false,
            lintas_angkatan: false,
            halaman: hal,
            sekbid_id: sbId,
            sekbid_nama: sbNama,
            angkatan_id: sim.angkatan_id || a.angkatan_id || null,
            angkatan: sim.angkatan || a.angkatan || "",
        };
    },

    async refreshAkses() {
        const u = OsisAuth.getUser();
        if (!u || u.mode !== "osis" || !u.id || typeof aksesSaya !== "function") {
            try { localStorage.removeItem(OsisAuth.AKSES_KEY); } catch {}
            return null;
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            return OsisAuth.getAkses();
        }
        try {
            const a = await aksesSaya(u.id);
            try { localStorage.setItem(OsisAuth.AKSES_KEY, JSON.stringify(a || null)); } catch {}
            if (a) {
                try {
                    const cur = OsisAuth.getUser();
                    if (cur && Number(cur.id) === Number(u.id)) {
                        let dirty = false;
                        if ("angkatan_id" in a && cur.angkatan_id !== a.angkatan_id) {
                            cur.angkatan_id = a.angkatan_id;
                            dirty = true;
                        }
                        if ("angkatan" in a && a.angkatan && cur.angkatan !== a.angkatan) {
                            cur.angkatan = a.angkatan;
                            dirty = true;
                        }
                        if ("lintas_angkatan" in a && cur.lintas_angkatan !== !!a.lintas_angkatan) {
                            cur.lintas_angkatan = !!a.lintas_angkatan;
                            dirty = true;
                        }
                        if (dirty) localStorage.setItem(OsisAuth.KEY, JSON.stringify(cur));
                    }
                } catch {}
            }
            OsisAuth.syncSimulasiNotice();
            return OsisAuth.getAkses();
        } catch (err) {
            console.error("Gagal muat hak akses:", err);
            return OsisAuth.getAkses();
        }
    },

    getAngkatanList() {
        try {
            const arr = JSON.parse(localStorage.getItem(OsisAuth.ANGKATAN_LIST_KEY) || "[]");
            return Array.isArray(arr) ? arr : [];
        } catch {
            return [];
        }
    },

    setAngkatanList(list) {
        try {
            localStorage.setItem(OsisAuth.ANGKATAN_LIST_KEY, JSON.stringify(Array.isArray(list) ? list : []));
        } catch {}
    },

    isLintasAngkatan() {
        const u = OsisAuth.getUser();
        if (!u || u.mode !== "osis") return false;
        const a = OsisAuth.getAkses();
        if (a && typeof a.lintas_angkatan === "boolean") return a.lintas_angkatan;
        if (a && a.super) return true;
        if (typeof u.lintas_angkatan === "boolean") return u.lintas_angkatan;
        const jab = String(u.jabatan || "").trim().toUpperCase();
        const ang = String(u.angkatan || "").trim().toUpperCase();
        return jab === "PEMBINA" || ang === "PEMBINA";
    },

    getAngkatanAktif() {
        const u = OsisAuth.getUser();
        if (!u || u.mode !== "osis") return null;
        if (!OsisAuth.isLintasAngkatan()) {
            const a = OsisAuth.getAkses();
            if (a && a.angkatan_id) return Number(a.angkatan_id);
            return u.angkatan_id ? Number(u.angkatan_id) : null;
        }
        const list = OsisAuth.getAngkatanList();
        let saved = 0;
        try { saved = Number(localStorage.getItem(OsisAuth.ANGKATAN_AKTIF_KEY) || 0); } catch {}
        if (saved > 0 && (list.length === 0 || list.some((x) => Number(x.id) === saved))) {
            return saved;
        }
        if (u.angkatan_id) {
            const uid = Number(u.angkatan_id);
            if (uid > 0) return uid;
        }
        if (list.length > 0) {
            const yr = new Date().getFullYear();
            const pick = list.find((x) => x.aktif && Number(x.tahun) === yr)
                || list.find((x) => x.aktif)
                || list[0];
            if (pick && pick.id) return Number(pick.id);
        }
        return null;
    },

    getAngkatanAktifObj() {
        const id = OsisAuth.getAngkatanAktif();
        const list = OsisAuth.getAngkatanList();
        if (id) {
            const hit = list.find((x) => Number(x.id) === Number(id));
            if (hit) return hit;
        }
        const u = OsisAuth.getUser();
        if (u && u.mode === "osis") {
            return {
                id: u.angkatan_id || id || null,
                nama: String(u.angkatan || "").trim(),
                kode: "",
            };
        }
        return null;
    },

    setAngkatanAktif(id) {
        if (!OsisAuth.isLintasAngkatan()) return OsisAuth.getAngkatanAktif();
        const num = Number(id || 0);
        try {
            if (num > 0) localStorage.setItem(OsisAuth.ANGKATAN_AKTIF_KEY, String(num));
            else localStorage.removeItem(OsisAuth.ANGKATAN_AKTIF_KEY);
        } catch {}
        OsisAuth.clearScopedCache();
        return OsisAuth.getAngkatanAktif();
    },

    clearScopedCache() {
        try {
            const rm = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (!k) continue;
                if (k.startsWith("osis_cache_") && (
                    /_ang_/.test(k) ||
                    /_(kas|saldo_awal|absensi|absensi_acara|absensi_panitia|tabungan|anggota|agenda_|kalender|program|notulensi|informasi|dokumen|poster|osis_visitor|osis_users|akses_matriks|wawancara_|tes_)/.test(k)
                )) {
                    rm.push(k);
                }
            }
            rm.forEach((k) => localStorage.removeItem(k));
        } catch {}
    },

    // Punya kendali atas halaman? super/'*' -> semua true.
    bisa(halaman) {
        const u = OsisAuth.getUser();
        if (!u || u.mode !== "osis") return false;
        const a = OsisAuth.getAkses();
        if (!a) return false;
        if (a.super) return true;
        const list = Array.isArray(a.halaman) ? a.halaman : [];
        return list.includes(halaman) || list.includes("*");
    },

    isSuper() {
        const u = OsisAuth.getUser();
        const a = OsisAuth.getAkses();
        return !!(u && u.mode === "osis" && a && a.super);
    },

    // Guard aksi tulis: false + toast kalau tidak boleh.
    butuh(halaman, pesan) {
        if (OsisAuth.bisa(halaman)) return true;
        if (typeof showToast === "function") {
            showToast(pesan || "Kamu tidak punya kendali atas halaman ini.", "error");
        }
        return false;
    },

    // Cek user itu guest LEGACY (mode "guest" baru, "tamu" = sisa sesi lama).
    // Guest sudah dihapus — sisa cache-nya dibuang paksa di syncAuth.
    isGuest(user) {
        return !!user && (user.mode === "guest" || user.mode === "tamu");
    },

    // Cek user itu akun biasa (publik terdaftar, tanpa hak OSIS).
    isBiasa(user) {
        return !!user && user.mode === "biasa";
    },

    // Masuk sebagai guest LEGACY — SUDAH DIHAPUS, jangan dipakai kode baru.
    // Dipertahankan biar file lama yang manggil tidak pecah; isinya langsung
    // dibuang (syncAuth juga membuang cache guest saat halaman dimuat).
    loginGuest(nickname) {
        OsisAuth.buangCacheOsis();
    },

    // Masuk sebagai anggota OSIS (dipanggil setelah signIn Auth sukses).
    // userObj = baris osis_users TANPA password. Session JWT dipegang supabase-js.
    loginOsis(userObj) {
        const prev = OsisAuth.getUser();
        const aman = { ...userObj };
        delete aman.password;
        aman.mode = "osis";
        if (prev && Number(prev.id) !== Number(aman.id)) {
            try { localStorage.removeItem(OsisAuth.ANGKATAN_AKTIF_KEY); } catch {}
            OsisAuth.clearScopedCache();
        }
        localStorage.setItem(OsisAuth.KEY, JSON.stringify(aman));
    },

    // Masuk sebagai akun biasa (dipanggil setelah signIn Auth sukses).
    // userObj = baris biasa_users. Tanpa hak OSIS apa pun.
    loginBiasa(userObj) {
        const aman = { ...userObj };
        delete aman.password;
        aman.mode = "biasa";
        localStorage.setItem(OsisAuth.KEY, JSON.stringify(aman));
    },

    buangCacheOsis() {
        try { localStorage.removeItem(OsisAuth.KEY); } catch {}
        try { localStorage.removeItem(OsisAuth.AKSES_KEY); } catch {}
        try { localStorage.removeItem(OsisAuth.ANGKATAN_AKTIF_KEY); } catch {}
        try { sessionStorage.removeItem(OsisAuth.SIMULASI_KEY); } catch {}
        OsisAuth.clearScopedCache();
        OsisAuth.syncSimulasiNotice();
    },

    // Sinkronkan cache dengan session Auth. Dipanggil tiap halaman dimuat
    // sebelum renderHeader. Offline/gagal baca session: pertahankan cache.
    async syncAuth() {
        const cached = OsisAuth.getUser();
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            if (cached && OsisAuth.isGuest(cached)) OsisAuth.buangCacheOsis();
            return;
        }
        let session = null;
        let errSession = null;
        try {
            const r = await supa.auth.getSession();
            session = r && r.data ? r.data.session : null;
            errSession = r ? r.error : null;
        } catch {
            return; // CDN belum termuat / offline total — jangan utak-atik cache
        }
        if (!session) {
            // Saat JWT >1 jam dan koneksi putus/lemot, getSession() gagal refresh
            // token lalu mengembalikan { session: null, error } tanpa melempar catch.
            // Jangan buang cache login/data supaya mode offline tetap jalan.
            if (errSession) {
                const msg = String(errSession.message || errSession.name || errSession || "");
                const status = Number(errSession.status || 0);
                const gagalJaringan =
                    (typeof navigator !== "undefined" && navigator.onLine === false) ||
                    errSession.name === "AuthRetryableFetchError" ||
                    errSession.name === "AbortError" ||
                    status >= 500 ||
                    status === 408 ||
                    status === 429 ||
                    (!status && /offline|fetch|network|abort|timeout|retryable|lock|acquire/i.test(msg));
                if (gagalJaringan) {
                    if (cached && OsisAuth.isGuest(cached)) OsisAuth.buangCacheOsis();
                    return;
                }
            }
            // Tidak ada session tapi cache bilang login (OSIS/biasa = basi:
            // logout di tab lain / token dicabut; guest = legacy dihapus) ->
            // buang biar tidak dikira login.
            if (cached && (cached.mode === "osis" || cached.mode === "biasa" || OsisAuth.isGuest(cached))) {
                OsisAuth.buangCacheOsis();
            }
            return;
        }
        if (cached && cached.mode === "osis" && cached.auth_id === session.user.id && cached.id && cached.auth_email && ("angkatan_id" in cached)) {
            return; // sudah sinkron
        }
        if (cached && cached.mode === "biasa" && cached.auth_id === session.user.id && cached.id) {
            return; // sudah sinkron
        }
        // Cache guest legacy: buang lalu lanjut resolve session di bawah
        // (biar tidak return dini).
        if (cached && OsisAuth.isGuest(cached)) OsisAuth.buangCacheOsis();
        try {
            const rowOsis = (typeof getOsisUserByAuthId === "function")
                ? await getOsisUserByAuthId(session.user.id) : null;
            if (rowOsis) {
                OsisAuth.loginOsis(rowOsis);
                try { await OsisAuth.refreshAkses(); } catch {}
                return;
            }
            const rowBiasa = (typeof getBiasaUserByAuthId === "function")
                ? await getBiasaUserByAuthId(session.user.id) : null;
            if (rowBiasa) {
                OsisAuth.loginBiasa(rowBiasa);
                return;
            }
            // Session valid tapi tidak terlink ke akun mana pun (pendaftar liar)
            // -> keluar lokal saja (jangan cabut sesi di perangkat lain).
            try { await supa.auth.signOut({ scope: "local" }); } catch {}
            OsisAuth.buangCacheOsis();
        } catch {
            // Offline saat fetch baris: pertahankan cache lama apa adanya.
        }
    },

    async logout() {
        // Catat dulu selagi identitas masih ada (fire-and-forget), baru buang cache.
        try { catatAksi("logout", ""); } catch {}
        // Cache dibuang DULU secara sinkron (pemanggil sync langsung lihat logout),
        // session Auth dicabut secara lokal saja agar APK / browser lain tidak ikut ter-logout.
        OsisAuth.buangCacheOsis();
        try { await supa.auth.signOut({ scope: "local" }); } catch {}
    },

    async confirmLogout() {
        const yakin = await OsisAuth.tanya("Yakin mau logout?");
        if (!yakin) return;
        OsisAuth.logout();
        OsisAuth.renderHeader();
        // Reload biar tidak ada tampilan basi (gate polling, form terisi nama, dsb.).
        try { location.reload(); } catch {}
    },

    // Konfirmasi universal: showPopup kalau ada, fallback native confirm.
    // (Semua halaman areaAuth memuat show-popup.js — fallback cuma jaga-jaga.)
    async tanya(pesan) {
        try {
            if (typeof showPopup === "function") return !!(await showPopup(pesan, "confirm"));
        } catch {}
        return true;
    },

    // Nama buat ditampilin: OSIS -> nama anggota, biasa -> nama akun.
    displayName(user) {
        if (!user) return "";
        if (user.mode === "osis") return String(user.nama || user.username || "").trim();
        if (user.mode === "biasa") return String(user.nama || user.username || "").trim();
        return String(user.nickname || "").trim();
    },

    // Render area auth di header publik & internal (anti-kedip bila data identik)
    renderHeader() {
        OsisAuth.syncSimulasiNotice();
        const area = document.getElementById("areaAuth");
        if (!area) return;
        // Hangatkan cache hak kendali tiap buka halaman (fire-and-forget)
        try {
            const u0 = OsisAuth.getUser();
            if (u0 && u0.mode === "osis") OsisAuth.refreshAkses().catch(() => {});
        } catch {}
        const user = OsisAuth.getUser();
        const diSub = /(^|\/)osis\//.test(String(location.pathname || "").replace(/\\/g, "/"));
        const sig = user
            ? [user.mode || "", user.id || "", OsisAuth.displayName(user), user.jabatan || "", diSub ? "1" : "0"].join("|")
            : ("anon|" + (diSub ? "1" : "0"));
        if (area.dataset && area.dataset.authSig === sig && area.children.length > 0) {
            return;
        }
        if (area.dataset) area.dataset.authSig = sig;

        if (!user) {
            area.innerHTML = `
                <a href="${diSub ? "../" : ""}login" class="btn btn-red btn-sm" onclick="OsisAuth.simpanBack()"><i class="fa-solid fa-right-to-bracket"></i> Masuk</a>`;
            return;
        }

        const isOsis = user.mode === "osis";
        const isBiasa = user.mode === "biasa";
        const ikon = isOsis ? '<i class="fa-solid fa-id-card"></i>' : '<i class="fa-solid fa-user"></i>';
        const judul = isOsis ? (user.jabatan || "Anggota OSIS") : (isBiasa ? "Akun Biasa" : "Tamu");
        const namaChip = escapeHtml(OsisAuth.displayName(user)) || escapeHtml(user.username || "Akun");
        const tombolKeluar = `
            <button class="icon-btn" title="Keluar" onclick="OsisAuth.confirmLogout()">
                <i class="fa-solid fa-arrow-right-from-bracket"></i>
            </button>`;
        if (isOsis) {
            const hrefChip = ((diSub ? "" : "osis/") + "profil");
            area.innerHTML = `
                <a href="${hrefChip}" class="user-chip" title="${escapeHtml(judul)} — klik untuk buka profil">
                    ${ikon}
                    ${namaChip}
                </a>
                ${tombolKeluar}`;
            return;
        }
        area.innerHTML = `
            <span class="user-chip ${isBiasa ? "" : "chip-guest"}" title="${escapeHtml(judul)}">
                ${ikon}
                ${namaChip}
            </span>
            ${tombolKeluar}`;
    },

    // Simpan halaman sekarang biar login bisa balik ke sini (URL login tetap bersih)
    simpanBack() {
        try { sessionStorage.setItem("osis_login_back", "index" + location.hash); }
        catch (e) {}
    },

    // =========================================================================
    // SIMULASI ROLE (KHUSUS SUPER ADMIN — HANYA TAB INI / sessionStorage)
    // =========================================================================
    _escSim(s) {
        if (typeof escapeHtml === "function") return escapeHtml(s);
        return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => (
            { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
        ));
    },

    _angkatanDefaultSimulasi() {
        const u = OsisAuth.getUser() || {};
        const asli = OsisAuth.getAksesAsli() || {};
        const list = OsisAuth.getAngkatanList();
        let saved = 0;
        try { saved = Number(localStorage.getItem(OsisAuth.ANGKATAN_AKTIF_KEY) || 0); } catch {}
        let pickId = saved || Number(asli.angkatan_id || u.angkatan_id || 0) || 0;
        if (!pickId && list.length > 0) {
            const yr = new Date().getFullYear();
            const hit = list.find((x) => x.aktif && Number(x.tahun) === yr)
                || list.find((x) => x.aktif)
                || list[0];
            if (hit && hit.id) pickId = Number(hit.id);
        }
        const obj = pickId ? list.find((x) => Number(x.id) === Number(pickId)) : null;
        return {
            id: pickId || null,
            nama: (obj && (obj.nama || obj.kode)) || String(asli.angkatan || u.angkatan || "").trim(),
        };
    },

    labelSimulasi(sim) {
        const s = sim || OsisAuth.getSimulasi();
        if (!s) return "";
        if (s.mode !== "custom") return "OSIS Biasa";
        const hal = Array.isArray(s.halaman) ? s.halaman : [];
        const bag = [];
        if (hal.length === 1) bag.push(hal[0]);
        else if (hal.length === 2) bag.push(hal[0] + ", " + hal[1]);
        else if (hal.length > 2) bag.push(hal.length + " hak");
        if (s.sekbid_id) bag.push(s.sekbid_nama || ("Sekbid " + s.sekbid_id));
        return bag.length ? bag.join(" · ") : "OSIS Biasa";
    },

    syncSimulasiNotice() {
        try {
            if (typeof Notice === "undefined" || !Notice.show) return;
            const sim = OsisAuth.getSimulasi();
            if (!sim) {
                Notice.hide("simulasi-role");
                return;
            }
            Notice.show("simulasi-role", {
                text: "Mode Uji: " + OsisAuth.labelSimulasi(sim) + " · Atur",
                icon: "fa-solid fa-flask",
                type: "yellow",
                title: "Klik untuk ganti preset/hak uji atau kembali ke Super Admin",
                onClick: () => OsisAuth.bukaPopupSimulasi(),
            });
        } catch {}
    },

    setSimulasi(cfg, reload = true) {
        if (!OsisAuth.isSuperAsli()) return false;
        const lama = OsisAuth.getSimulasi();
        const angDef = OsisAuth._angkatanDefaultSimulasi();
        if (!cfg || !cfg.aktif || cfg.mode === "off") {
            try { sessionStorage.removeItem(OsisAuth.SIMULASI_KEY); } catch {}
        } else {
            const list = OsisAuth.getAngkatanList();
            const angId = Number(cfg.angkatan_id || (lama && lama.angkatan_id) || angDef.id || 0) || null;
            const angObj = angId ? list.find((x) => Number(x.id) === Number(angId)) : null;
            const angNama = (angObj && (angObj.nama || angObj.kode))
                || String(cfg.angkatan || (lama && lama.angkatan) || angDef.nama || "").trim();
            const mode = cfg.mode === "custom" ? "custom" : "baca";
            const hal = mode === "custom" && Array.isArray(cfg.halaman)
                ? [...new Set(cfg.halaman.map((x) => String(x || "").trim()).filter(Boolean))]
                : [];
            const sbId = mode === "custom" && cfg.sekbid_id ? Number(cfg.sekbid_id) : null;
            const sbNama = sbId ? String(cfg.sekbid_nama || ("Sekbid " + sbId)).trim() : null;
            const simpan = {
                aktif: true,
                mode,
                halaman: hal,
                sekbid_id: sbId,
                sekbid_nama: sbNama,
                angkatan_id: angId,
                angkatan: angNama,
            };
            try { sessionStorage.setItem(OsisAuth.SIMULASI_KEY, JSON.stringify(simpan)); } catch {}
        }
        OsisAuth.clearScopedCache();
        OsisAuth.syncSimulasiNotice();
        if (reload) {
            try { location.reload(); } catch {}
        }
        return true;
    },

    toggleSimulasi(nyala) {
        if (!OsisAuth.isSuperAsli()) return false;
        if (nyala) {
            return OsisAuth.setSimulasi({ aktif: true, mode: "baca" }, true);
        }
        return OsisAuth.setSimulasi(null, true);
    },

    _pasangCssSimulasi() {
        if (document.getElementById("osisSimPopupCss")) return;
        const st = document.createElement("style");
        st.id = "osisSimPopupCss";
        st.textContent =
            ".osim-wrap{display:flex;flex-direction:column;gap:10px;max-height:54vh;overflow-y:auto;padding:2px 4px 2px 1px}" +
            ".osim-sub{font-size:.78rem;color:var(--gray);line-height:1.4;margin:0}" +
            ".osim-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}" +
            ".osim-mode{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:9px 6px;border:2.5px solid var(--bd,var(--ink));border-radius:12px;background:var(--paper);color:var(--ink);font:inherit;font-size:.73rem;font-weight:800;cursor:pointer;text-align:center;transition:transform .12s,box-shadow .12s}" +
            ".osim-mode i{font-size:.95rem}" +
            ".osim-mode.on{background:var(--yellow);color:var(--on-yellow,#1a1314);box-shadow:3px 3px 0 var(--sh,var(--ink));transform:translate(-1px,-1px)}" +
            ".osim-note{padding:9px 11px;border:2px solid var(--bd,var(--ink));border-radius:12px;background:var(--paper-2);font-size:.77rem;line-height:1.42;color:var(--ink)}" +
            ".osim-sec-lbl{font-size:.68rem;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:var(--gray);margin:2px 0 4px}" +
            ".osim-presets{display:flex;flex-wrap:wrap;gap:5px}" +
            ".osim-pre{padding:4px 9px;border:2px solid var(--bd,var(--ink));border-radius:999px;background:var(--white);color:var(--ink);font:inherit;font-size:.7rem;font-weight:800;cursor:pointer}" +
            ".osim-pre:hover{background:var(--yellow);color:var(--on-yellow,#1a1314)}" +
            ".osim-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}" +
            ".osim-chip{display:flex;align-items:center;gap:6px;padding:7px 9px;border:2px solid var(--bd,var(--ink));border-radius:10px;background:var(--paper);color:var(--ink);font:inherit;font-size:.76rem;font-weight:700;cursor:pointer;text-align:left}" +
            ".osim-chip i{font-size:.75rem;opacity:.35}" +
            ".osim-chip.on{background:var(--green-bg,#e7f8ec);border-color:var(--green,#1a7f37);color:var(--ink);font-weight:800}" +
            ".osim-chip.on i{opacity:1;color:var(--green,#1a7f37)}" +
            ".osim-sel{width:100%;border:2px solid var(--bd,var(--ink));border-radius:10px;padding:8px 10px;font:inherit;font-size:.82rem;font-weight:700;background:var(--paper);color:var(--ink)}";
        try { document.head.appendChild(st); } catch {}
    },

    async bukaPopupSimulasi() {
        if (!OsisAuth.isSuperAsli() || typeof showPopup !== "function") return;
        OsisAuth._pasangCssSimulasi();

        let sekbidList = [];
        try {
            if (typeof Cache !== "undefined" && Cache.get) sekbidList = Cache.get("sekbid") || [];
            if ((!Array.isArray(sekbidList) || !sekbidList.length) && typeof getSekbid === "function") {
                sekbidList = (await getSekbid().catch(() => [])) || [];
            }
        } catch {}
        if (!Array.isArray(sekbidList) || !sekbidList.length) {
            sekbidList = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, nama: "Sekbid " + (i + 1) }));
        }

        let angList = OsisAuth.getAngkatanList();
        if ((!angList || !angList.length) && typeof getAngkatanList === "function") {
            try { angList = (await getAngkatanList().catch(() => [])) || []; } catch {}
        }

        const sim = OsisAuth.getSimulasi();
        const angDef = OsisAuth._angkatanDefaultSimulasi();
        const st = {
            mode: sim ? (sim.mode === "custom" ? "custom" : "baca") : "off",
            halaman: new Set(sim && Array.isArray(sim.halaman) ? sim.halaman : []),
            sekbid_id: sim && sim.sekbid_id ? Number(sim.sekbid_id) : 0,
            angkatan_id: Number((sim && sim.angkatan_id) || angDef.id || 0) || 0,
        };

        const esc = OsisAuth._escSim;
        const sbOpts = [`<option value="0">Tanpa Sekbid (Umum)</option>`]
            .concat(sekbidList.map((s) => {
                const nm = s.nama || ("Sekbid " + s.id);
                const lbl = s.kategori ? `${nm} (${s.kategori})` : nm;
                return `<option value="${esc(s.id)}" data-nama="${esc(nm)}"${Number(s.id) === st.sekbid_id ? " selected" : ""}>${esc(lbl)}</option>`;
            })).join("");

        const angOpts = (angList || []).map((a) => {
            const lbl = String(a.nama || a.kode || ("Angkatan " + a.id)) + (a.aktif === false ? " (Arsip)" : "");
            return `<option value="${esc(a.id)}"${Number(a.id) === st.angkatan_id ? " selected" : ""}>${esc(lbl)}</option>`;
        }).join("");

        const renderChips = (arr) => arr.map(([k, lbl]) => {
            const on = st.halaman.has(k);
            return `<button type="button" class="osim-chip${on ? " on" : ""}" data-osim-hal="${esc(k)}"><i class="fa-solid ${on ? "fa-circle-check" : "fa-circle"}"></i><span>${esc(lbl)}</span></button>`;
        }).join("");

        const serialize = () => {
            const sbObj = sekbidList.find((x) => Number(x.id) === Number(st.sekbid_id));
            return JSON.stringify({
                aktif: st.mode !== "off",
                mode: st.mode,
                halaman: Array.from(st.halaman),
                sekbid_id: st.sekbid_id || null,
                sekbid_nama: sbObj ? (sbObj.nama || ("Sekbid " + sbObj.id)) : null,
                angkatan_id: st.angkatan_id || null,
            });
        };

        const html = `
            <input type="hidden" id="uniInput_simCfg" value="${esc(serialize())}" />
            <div class="osim-wrap" id="osimRoot">
                <p class="osim-sub">Tes tampilan &amp; batas akses pengurus biasa di tab ini tanpa logout dari akun Super Admin.</p>
                <div class="osim-modes">
                    <button type="button" class="osim-mode${st.mode === "off" ? " on" : ""}" data-osim-mode="off">
                        <i class="fa-solid fa-crown"></i><span>Super Admin</span>
                    </button>
                    <button type="button" class="osim-mode${st.mode === "baca" ? " on" : ""}" data-osim-mode="baca">
                        <i class="fa-solid fa-user"></i><span>OSIS Biasa</span>
                    </button>
                    <button type="button" class="osim-mode${st.mode === "custom" ? " on" : ""}" data-osim-mode="custom">
                        <i class="fa-solid fa-sliders"></i><span>Pilih Hak</span>
                    </button>
                </div>
                <div id="osimInfoOff" class="osim-note" style="${st.mode === "off" ? "" : "display:none"}">
                    Kembali ke mode asli <b>Super Admin</b> (semua menu, kendali penuh, &amp; lintas angkatan aktif).
                </div>
                <div id="osimInfoBaca" class="osim-note" style="${st.mode === "baca" ? "" : "display:none"}">
                    Simulasi <b>OSIS Biasa (Baca Saja)</b>: menu Super Admin disembunyikan, semua tombol tambah/edit/hapus dikunci, &amp; angkatan dikunci.
                </div>
                <div id="osimAngBox" style="${st.mode === "off" || !angOpts ? "display:none" : ""}">
                    <div class="osim-sec-lbl">Kunci ke Angkatan</div>
                    <select class="osim-sel" id="osimSelAng">${angOpts}</select>
                </div>
                <div id="osimCustomBox" style="${st.mode === "custom" ? "" : "display:none"}">
                    <div class="osim-sec-lbl">Preset Cepat</div>
                    <div class="osim-presets" style="margin-bottom:8px">
                        <button type="button" class="osim-pre" data-osim-pre="reset">Kosongkan</button>
                        <button type="button" class="osim-pre" data-osim-pre="sekretaris">Sekretaris</button>
                        <button type="button" class="osim-pre" data-osim-pre="bendahara">Bendahara</button>
                        <button type="button" class="osim-pre" data-osim-pre="publik">Publik/Media</button>
                    </div>
                    <div class="osim-sec-lbl">Sekbid (Agenda / Program / Kalender)</div>
                    <select class="osim-sel" id="osimSelSekbid" style="margin-bottom:8px">${sbOpts}</select>
                    <div class="osim-sec-lbl">Hak Halaman OSIS (/osis)</div>
                    <div class="osim-grid" style="margin-bottom:8px">${renderChips(OsisAuth.SIM_HAL_OSIS)}</div>
                    <div class="osim-sec-lbl">Hak Situs Publik</div>
                    <div class="osim-grid">${renderChips(OsisAuth.SIM_HAL_WEB)}</div>
                </div>
            </div>`;

        const janji = showPopup("", "form", {
            title: "Simulasi Role OSIS",
            icon: '<i class="fa-solid fa-flask"></i>',
            fields: [{ name: "simCfg", type: "custom", html }],
        });

        const ov = document.getElementById("uniOverlay");
        const root = document.getElementById("osimRoot");
        const inp = document.getElementById("uniInput_simCfg");
        const btnYes = document.getElementById("uniBtnYes");
        if (btnYes) btnYes.textContent = "Terapkan";

        const syncUi = () => {
            if (!root || !inp) return;
            root.querySelectorAll("[data-osim-mode]").forEach((b) => {
                b.classList.toggle("on", b.getAttribute("data-osim-mode") === st.mode);
            });
            const elOff = document.getElementById("osimInfoOff");
            const elBaca = document.getElementById("osimInfoBaca");
            const elAng = document.getElementById("osimAngBox");
            const elCus = document.getElementById("osimCustomBox");
            if (elOff) elOff.style.display = st.mode === "off" ? "" : "none";
            if (elBaca) elBaca.style.display = st.mode === "baca" ? "" : "none";
            if (elAng) elAng.style.display = (st.mode !== "off" && angOpts) ? "" : "none";
            if (elCus) elCus.style.display = st.mode === "custom" ? "" : "none";
            root.querySelectorAll("[data-osim-hal]").forEach((b) => {
                const k = b.getAttribute("data-osim-hal");
                const on = st.halaman.has(k);
                b.classList.toggle("on", on);
                const ico = b.querySelector("i");
                if (ico) ico.className = "fa-solid " + (on ? "fa-circle-check" : "fa-circle");
            });
            inp.value = serialize();
        };

        if (root && ov) {
            root.addEventListener("click", (e) => {
                const mBtn = e.target.closest("[data-osim-mode]");
                if (mBtn) {
                    st.mode = mBtn.getAttribute("data-osim-mode") || "baca";
                    syncUi();
                    return;
                }
                const pBtn = e.target.closest("[data-osim-pre]");
                if (pBtn) {
                    const pre = pBtn.getAttribute("data-osim-pre");
                    st.halaman.clear();
                    if (pre === "sekretaris") ["absensi", "notulensi", "dokumen", "anggota"].forEach((k) => st.halaman.add(k));
                    else if (pre === "bendahara") ["keuangan", "uang-kas", "tabungan"].forEach((k) => st.halaman.add(k));
                    else if (pre === "publik") ["galeri", "kegiatan", "prestasi", "poster", "informasi"].forEach((k) => st.halaman.add(k));
                    syncUi();
                    return;
                }
                const hBtn = e.target.closest("[data-osim-hal]");
                if (hBtn) {
                    const k = hBtn.getAttribute("data-osim-hal");
                    if (st.halaman.has(k)) st.halaman.delete(k);
                    else st.halaman.add(k);
                    syncUi();
                }
            });
            document.getElementById("osimSelSekbid")?.addEventListener("change", (e) => {
                st.sekbid_id = Number(e.target.value || 0) || 0;
                syncUi();
            });
            document.getElementById("osimSelAng")?.addEventListener("change", (e) => {
                st.angkatan_id = Number(e.target.value || 0) || 0;
                syncUi();
            });
        }

        const rawHasil = await janji;
        if (!rawHasil) return;
        try {
            const cfg = JSON.parse(rawHasil);
            if (!cfg.aktif || cfg.mode === "off") {
                if (!sim) {
                    if (typeof showToast === "function") showToast("Sudah dalam mode Super Admin.", "info");
                    return;
                }
                OsisAuth.setSimulasi(null, true);
                return;
            }
            OsisAuth.setSimulasi(cfg, true);
        } catch {}
    }
};

window.OsisAuth = OsisAuth;

async function OsisAuthInit() {
  // Render chip dari cache sinkron DULU biar tidak pernah kosong saat nunggu getSession
  OsisAuth.renderHeader();
  try {
    await OsisAuth.syncAuth();
  } catch {}
  OsisAuth.renderHeader();
}

if (typeof onReady === "function") {
  onReady(() => OsisAuthInit());
} else if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => OsisAuthInit());
} else {
  OsisAuthInit();
}
