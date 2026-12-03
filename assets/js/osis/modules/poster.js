// =========================================================================
// POSTER — feed foto + caption (arsip peringatan), 1 foto per poster
// Container #posterGrid di view poster, render via SWR.
// Tambah via FAB -> popup form (foto drag&drop, judul, caption)
// =========================================================================

const Poster = {
    cache: [],
    offset: 0, // jumlah baris terakumulasi = offset fetch berikutnya
    habis: false, // true kalau server sudah tidak punya baris lagi
    loading: false,
    perPage: 200,
    terinisialisasi: false,
    pendingFile: null,

    init() {
        if (Poster.terinisialisasi) return;
        Poster.terinisialisasi = true;
        if (typeof OsisAuth.refreshAkses === "function") {
            OsisAuth.refreshAkses().then(() => { Poster.cekLogin(); Poster.render(); }).catch(() => {});
        }
        Poster.cekLogin();
        Poster.muat();
        window.addEventListener("osis:angkatan-ready", () => { try { Poster.render(); } catch {} });
    },

    cekLogin() {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        const osis = !!(u && u.mode === "osis");
        const boleh = osis && OsisAuth.bisa && OsisAuth.bisa("poster");
        const btn = document.getElementById("btnTambahPoster");
        if (btn) btn.style.display = boleh ? "" : "none";
        const grid = document.getElementById("posterGrid");
        if (grid) grid.classList.toggle("mode-osis", !!boleh);
    },

    // Muat paginasi hemat egress (12/fetch) + infinite scroll.
    // Cache.get cuma buat render instan, Cache.set cuma pas habis.
    async muat(awal = true) {
        const grid = document.getElementById("posterGrid");
        if (!grid) return;
        if (Poster.loading) return;
        if (!awal && Poster.habis) return;
        Poster.loading = true;
        if (awal) {
            Poster.offset = 0;
            Poster.habis = false;
            const cached = Cache.get("poster");
            if (cached && cached.length) {
                Poster.cache = cached.slice();
                try { Poster.render(); } catch {}
            } else {
                Poster.cache = [];
                grid.innerHTML = `<div class="loading-block"><div class="spinner"></div>Memuat poster...</div>`;
            }
        } else {
            const btn = document.getElementById("posterLagi");
            if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memuat...'; }
        }
        try {
            if (awal && typeof navigator !== "undefined" && navigator.onLine === false && Poster.cache.length) {
                Poster.offset = Poster.cache.length;
                Poster.habis = true;
                Poster.render();
                return;
            }
            const rows = await getPoster(Poster.perPage, Poster.offset);
            if (awal) Poster.cache = []; // ganti render instan dengan fresh
            const ada = new Set(Poster.cache.map(p => String(p.id)));
            (rows || []).forEach(p => {
                if (!ada.has(String(p.id))) { ada.add(String(p.id)); Poster.cache.push(p); }
            });
            Poster.offset = Poster.cache.length;
            if (!rows || rows.length < Poster.perPage) {
                Poster.habis = true;
                Cache.set("poster", Poster.cache);
            } else if (awal) {
                try { simpanListCache("poster", Poster.cache, false); } catch {}
            }
            Poster.render();
        } catch (err) {
            console.error(err);
            const isOff = typeof adalahOfflineErr === "function" && adalahOfflineErr(err);
            if (awal && !Poster.cache.length) {
                grid.innerHTML = `<div class="pesan-empty"><i class="fa-solid fa-triangle-exclamation"></i> Gagal memuat poster. Cek koneksi.<br><br><button class="btn btn-red btn-sm" onclick="Poster.muat(true)"><i class="fa-solid fa-rotate-right"></i> Coba Lagi</button></div>`;
            } else if (!isOff && awal) {
                showToast("Gagal refresh, tampil data lama.", "error");
            } else if (!isOff) {
                showToast("Gagal muat lanjutan poster.", "error");
                try { Poster.render(); } catch {} // balikin tombol manual
            }
        } finally {
            Poster.loading = false;
        }
    },

    // Pasang observer sentinel; gagal (no IO) -> tombol manual yang tampil.
    jejaki() {
        try { if (Poster._io) Poster._io.disconnect(); } catch {}
        Poster._io = null;
        let io = null;
        try {
            if (!Poster.habis && typeof pasangSentinel === "function") {
                io = pasangSentinel("posterSentinel", () => Poster.muat(false));
            }
        } catch { io = null; }
        Poster._io = io;
        const btn = document.getElementById("posterLagi");
        if (btn) btn.style.display = (!io && !Poster.habis && (Poster.cache || []).length) ? "" : "none";
    },

    render() {
        const grid = document.getElementById("posterGrid");
        if (!grid) return;
        const semua = Poster.cache || [];
        const thnKini = String(new Date().getFullYear());
        const elTot = document.getElementById("posterStatTotal");
        if (elTot) elTot.textContent = String(semua.length);
        const elThn = document.getElementById("posterStatTahun");
        if (elThn) elThn.textContent = String(semua.filter(p => String(p.created_at || "").startsWith(thnKini)).length);

        const inpQ = document.getElementById("posterQ");
        if (inpQ && !inpQ.dataset.bound) {
            inpQ.dataset.bound = "1";
            inpQ.addEventListener("input", () => Poster.render());
        }
        const q = String(inpQ?.value || "").trim().toLowerCase();
        const data = q
            ? semua.filter(p => `${p.judul || ""} ${p.caption || ""}`.toLowerCase().includes(q))
            : semua;
        // Sentinel infinite scroll + tombol manual (fallback kalau no IO).
        const ekor = `<div id="posterSentinel" aria-hidden="true" style="height:2px"></div>
            <div style="text-align:center;margin:6px 0 2px"><button id="posterLagi" class="btn btn-white btn-sm" style="display:none" onclick="Poster.muat(false)"><i class="fa-solid fa-rotate-right"></i> Muat lagi</button></div>`;
        if (semua.length === 0) {
            grid.innerHTML = `<div class="pesan-empty"><i class="fa-solid fa-newspaper"></i> Belum ada poster. Segera hadir!</div>` + ekor;
            Poster.jejaki();
            return;
        }
        if (data.length === 0) {
            grid.innerHTML = `<div class="pesan-empty"><i class="fa-solid fa-magnifying-glass"></i> Tidak ada poster yang cocok dengan pencarian.</div>` + ekor;
            Poster.jejaki();
            return;
        }
        if (typeof OsisAngkatanUi !== "undefined" && OsisAngkatanUi.renderSplit) {
            grid.classList.remove("ang-acc-list");
            OsisAngkatanUi.renderSplit(grid, data, {
                key: "poster",
                label: "poster",
                bodyClass: "poster-feed-inner",
                hasFilter: false,
                emptyOwnHtml: `<div class="pesan-empty"><i class="fa-solid fa-newspaper"></i> Belum ada poster di angkatan ini.</div>`,
                afterHtml: ekor,
                renderItems: (items) => items.map(item => Poster.kartu(item)).join(""),
                onToggleOther: () => Poster.render()
            });
        } else {
            grid.innerHTML = data.map(item => Poster.kartu(item)).join("") + ekor;
        }
        Poster.jejaki();
    },

    fmtTanggal(iso) {
        try {
            return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
        } catch { return ""; }
    },

    kartu(item) {
        const judul = escapeHtml(item.judul || "");
        const caption = escapeHtml(item.caption || "");
        const foto = item.foto || "";
        const tgl = Poster.fmtTanggal(item.created_at);
        const isEdit = (typeof OsisAngkatanUi !== "undefined")
            ? OsisAngkatanUi.bisaKelolaItem("poster", item)
            : (typeof OsisAuth !== "undefined" && OsisAuth.bisa && OsisAuth.bisa("poster"));
        return `
            <article class="poster-card" data-poster-id="${item.id}">
                <div class="poster-head">
                    <span class="poster-ava"><i class="fa-solid fa-newspaper"></i></span>
                    <div class="poster-who">
                        <b>osis_tarpanone</b>
                        ${tgl ? `<small>${tgl}</small>` : ""}
                    </div>
                    ${isEdit ? `<button class="poster-del" onclick="event.stopPropagation(); Poster.hapus(${item.id})" title="Hapus poster"><i class="fa-solid fa-trash-can"></i></button>` : ""}
                </div>
                <div class="poster-media"><img src="${getFoto(foto)}" alt="${judul || "Poster"}" loading="lazy" onload="this.closest('.poster-media').classList.add('sudah-muat')" onerror="this.closest('.poster-media').style.display='none'" onclick="Poster.bukaPopup(${item.id})"><span class="poster-loading" aria-hidden="true"><span class="spinner"></span></span></div>
                <div class="poster-body">
                    <p>${judul ? `<b>${judul}</b> ` : ""}${caption} ${olehLabel(item)}</p>
                </div>
            </article>`;
    },

    bukaPopup(id) {
        const item = (Poster.cache || []).find(p => String(p.id) === String(id));
        if (!item || !item.foto) return;
        if (typeof Home !== "undefined" && Home.bukaFotoPopup) {
            const img = document.querySelector(`.poster-card[data-poster-id="${id}"] img`);
            Home.bukaFotoPopup(img || { src: getFoto(item.foto) }, item.judul || "Poster", item.caption || "", { oleh: item.pengunggah || "" });
        } else {
            window.open(getFoto(item.foto), "_blank");
        }
    },

    // ============ FORM POPUP ============
    bukaForm() {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") { showPopup("Cuma OSIS", "error"); return; }
        if (!OsisAuth.butuh("poster")) return;
        Poster.pendingFile = null;
        const existing = document.getElementById("posterFormOverlay");
        if (existing) existing.remove();
        const overlay = document.createElement("div");
        overlay.id = "posterFormOverlay";
        overlay.className = "osis-sheet";
        overlay.innerHTML = `
            <div class="osis-sheet-bg" aria-hidden="true"></div>
            <div class="osis-sheet-box is-wide">
                <div class="osis-sheet-top">
                    <div class="osis-sheet-drag" title="Tahan &amp; geser ke bawah untuk menutup">
                        <div class="osis-sheet-stripe"></div>
                        <span class="osis-sheet-pill"></span>
                    </div>
                    <div class="osis-sheet-head">
                        <div class="osis-sheet-head-l">
                            <span class="osis-sheet-ico red"><i class="fa-solid fa-image"></i></span>
                            <div class="osis-sheet-title-wrap">
                                <div class="osis-sheet-title-row">
                                    <span class="osis-sheet-title">Tambah Poster</span>
                                    <span class="osis-sheet-badge">Baru</span>
                                </div>
                                <div class="osis-sheet-sub">Unggah desain poster kegiatan dan lengkapi judul serta caption.</div>
                            </div>
                        </div>
                        <button type="button" class="icon-btn osis-sheet-close" onclick="Poster.tutupForm()" title="Tutup"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                </div>

                <div class="osis-sheet-body">
                    <div class="osis-fcols">
                        <div class="osis-fsec">
                            <div class="osis-fsec-head">
                                <span class="osis-fsec-lbl"><i class="fa-solid fa-cloud-arrow-up"></i> Media Poster</span>
                                <span class="osis-fsec-tag">Auto Kompres</span>
                            </div>
                            <div class="prestasi-drop" id="posterDrop">
                                <div class="prestasi-drop-inner" id="posterDropInner">
                                    <i class="fa-solid fa-cloud-arrow-up"></i>
                                    <span>Klik atau drag foto ke sini</span>
                                    <small>JPG/PNG, max 10MB (otomatis compress &lt;1MB)</small>
                                </div>
                                <img id="posterPreview" style="display:none; width:100%; height:100%; object-fit:cover; border-radius:12px;">
                            </div>
                            <input type="file" id="posterFormFile" accept="image/*" style="display:none">
                        </div>

                        <div class="osis-fsec">
                            <div class="osis-fsec-head">
                                <span class="osis-fsec-lbl"><i class="fa-solid fa-align-left"></i> Judul &amp; Caption</span>
                            </div>
                            <div class="field">
                                <label>Judul poster</label>
                                <input type="text" id="posterJudul" class="admin-input" placeholder="cth: Maulid Nabi 1447 H" maxlength="80">
                            </div>
                            <div class="field">
                                <label>Caption</label>
                                <textarea id="posterCaption" class="admin-input admin-textarea" placeholder="Caption poster..." rows="5"></textarea>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="osis-sheet-foot">
                    <span class="osis-sheet-hint"><kbd>Ctrl</kbd>+<kbd>Enter</kbd> simpan · tarik pil atas untuk tutup</span>
                    <div class="osis-sheet-acts">
                        <button type="button" class="btn btn-white" onclick="Poster.tutupForm()">Batal</button>
                        <button type="button" class="btn btn-red" id="btnSimpanPoster" onclick="Poster.simpanForm()"><i class="fa-solid fa-check"></i> Simpan</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        void overlay.offsetWidth;
        requestAnimationFrame(() => overlay.classList.add("open"));
        document.body.style.overflow = "hidden";
        overlay.addEventListener("click", (e) => { if (e.target === overlay) Poster.tutupForm(); });

        const drop = overlay.querySelector("#posterDrop");
        const fileInput = overlay.querySelector("#posterFormFile");
        const preview = overlay.querySelector("#posterPreview");
        const inner = overlay.querySelector("#posterDropInner");

        drop.addEventListener("click", () => fileInput.click());
        fileInput.addEventListener("change", () => {
            const f = fileInput.files && fileInput.files[0];
            if (f) Poster.handlePickedFile(f, preview, inner);
        });
        ["dragenter","dragover"].forEach(ev => {
            drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("dragover"); });
        });
        ["dragleave","drop"].forEach(ev => {
            drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("dragover"); });
        });
        drop.addEventListener("drop", (e) => {
            const f = e.dataTransfer.files && e.dataTransfer.files[0];
            if (f) Poster.handlePickedFile(f, preview, inner);
        });
    },

    tutupForm() {
        const el = document.getElementById("posterFormOverlay");
        if (el) {
            el.classList.remove("open", "active");
            setTimeout(() => { if (el.parentNode) el.remove(); }, 270);
        }
        document.body.style.overflow = "";
        Poster.pendingFile = null;
    },

    handlePickedFile(file, previewEl, innerEl) {
        if (!file || !file.type.startsWith("image/")) { showToast("File harus gambar", "error"); return; }
        Poster.pendingFile = file;
        const url = URL.createObjectURL(file);
        const preview = previewEl || document.getElementById("posterPreview");
        const inner = innerEl || document.getElementById("posterDropInner");
        if (preview) { preview.src = url; preview.style.display = "block"; }
        if (inner) inner.style.display = "none";
        const drop = document.getElementById("posterDrop");
        if (drop) drop.classList.add("has-file");
    },

    async simpanForm() {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") { showPopup("Cuma OSIS", "error"); return; }
        if (!OsisAuth.butuh("poster")) return;
        const judul = document.getElementById("posterJudul")?.value.trim() || "";
        const caption = document.getElementById("posterCaption")?.value.trim() || "";
        const file = Poster.pendingFile;
        if (!file) { showToast("Pilih foto dulu", "error"); return; }
        if (!judul && !caption) { showToast("Judul atau caption diisi dulu", "error"); return; }
        const __spec = () => ({ modul: "poster", op: "create",
            label: "Poster: " + String(judul || caption || "baru").slice(0, 42),
            payload: { judul, caption },
            files: [{ slot: "foto", file, name: file.name, type: file.type }],
            cacheKeys: ["poster"] });
        const __sesudahAntre = () => { Poster.tutupForm(); };
        if (typeof Outbox !== "undefined" && Outbox.offline()) {
            try { await Outbox.enqueue(__spec()); } catch (e) { showToast(e.message, "error"); return; }
            Outbox.sesudahAntre(__sesudahAntre);
            return;
        }
        const btn = document.getElementById("btnSimpanPoster");
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...'; }
        try {
            const ext = (file.name.split(".").pop()||"jpg").toLowerCase();
            const path = `poster/poster-${u.id}-${Date.now()}.${ext}`;
            await uploadFotoStorage(file, path);
            const newId = await buatPoster(u.id, judul, caption, path);
            if (!newId || newId <= 0) throw new Error("Gagal simpan (" + newId + ")");
            showToast("Poster ditambah!", "success");
            Poster.tutupForm();
            Cache.del("poster");
            await Poster.muat();
        } catch (err) {
            console.error(err);
            if (typeof Outbox !== "undefined" && await Outbox.enqueueOnNetErr(err, __spec())) {
                Outbox.sesudahAntre(__sesudahAntre);
                return;
            }
            if (String(err.message).includes("-1") || err.message === "ERR_NO_AUTH") {
                showPopup("Cuma akun OSIS yang bisa nambah poster.", "error");
            } else {
                showToast("Gagal simpan: " + err.message, "error");
            }
            if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check"></i> Simpan'; }
        }
    },

    async hapus(id) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        if (!OsisAuth.butuh("poster")) return;
        const item = (Poster.cache || []).find(p => String(p.id) === String(id));
        if (item && typeof OsisAngkatanUi !== "undefined" && !OsisAngkatanUi.bisaKelolaItem("poster", item)) {
            showToast("Poster ini milik angkatan lain (hanya lihat).", "info");
            return;
        }
        const yakin = await showPopup("Hapus poster ini? Fotonya ikut terhapus.", "confirm");
        if (!yakin) return;
        try {
            await hapusPoster(u.id, id);
            if (item && item.foto) { try { await hapusFotoStorage(item.foto); } catch {} }
            showToast("Poster dihapus", "success");
            Cache.del("poster");
            await Poster.muat();
        } catch (err) {
            console.error(err);
            if (err.message === "ERR_NO_AUTH") showPopup("Cuma akun OSIS yang bisa hapus.", "error");
            else showPopup("Gagal hapus: " + err.message, "error");
        }
    },
};

document.addEventListener("DOMContentLoaded", () => Poster.init());
