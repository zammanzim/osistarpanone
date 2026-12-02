// =========================================================================
// SITE EDIT — toggle di header, cuma OSIS. Bikin semua teks & foto
// jadi editable inline. Teks ke-save ke tabel site_content, foto ke
// bucket osis-foto via web_foto / pimpinan.
// =========================================================================

const SiteEdit = {
    active: false,
    fileTarget: null, // { type: 'web_foto', key } | { type: 'pimpinan', tahun } | { type: 'pimpinan_modal', tahun, field }
    pendingModalFotos: {}, // tahun -> { ketua_foto, wakil_foto, foto_angkatan }
    pendingAnggotaFotos: {}, // "id:123" | "temp:t..." -> path foto, dieksekusi pas popup ditutup
    pendingHapusAnggota: {}, // tahun -> Set(id) yang di-X, dieksekusi pas popup ditutup
    pendingHapusFotoAnggota: {}, // tahun -> [path] foto asli anggota yang dihapus, dibersihkan pas save sukses

    init() {
        const wrap = document.getElementById("editToggleWrap");
        const toggle = document.getElementById("editToggle");
        if (!wrap || !toggle) return;

        const u = OsisAuth.getUser && OsisAuth.getUser();
        const isOsis = !!(u && u.mode === "osis");
        // Tombol Edit cuma untuk super_admin (bukan semua OSIS).
        // Hak bisa datang belakangan (refresh async) — terapkan ulang setelahnya.
        const terapkanToggle = () => {
            const superUser = (typeof OsisAuth.isSuper === "function") && OsisAuth.isSuper();
            wrap.style.display = superUser ? "" : "none";
            const er = document.getElementById("headerMoreEditRow");
            if (er) er.style.display = superUser ? "" : "none";
        };
        terapkanToggle();
        if (isOsis && typeof OsisAuth.refreshAkses === "function") {
            OsisAuth.refreshAkses().then(terapkanToggle).catch(() => {});
        }
        // paksa edit mode mati pas refresh — jangan kebawa restore browser
        SiteEdit.active = false;
        document.body.classList.remove("edit-mode");
        toggle.checked = false;
        try { if (window.Notice && Notice.hide) Notice.hide("editmode"); } catch {}
        const moreEdit = document.getElementById("headerMoreEditToggle");
        if (moreEdit) moreEdit.checked = false;
        document.querySelectorAll("[data-edit-key]").forEach(el => el.contentEditable = "false");
        SiteEdit.removePhotoButtons();
        if (!isOsis) return;

        // load teks yang udah di-save
        SiteEdit.loadTexts();
        HeaderMore.refresh();

        // siapkan file input hidden sekali
        if (!document.getElementById("siteEditFileInput")) {
            const fi = document.createElement("input");
            fi.type = "file";
            fi.id = "siteEditFileInput";
            fi.accept = "image/*";
            fi.style.display = "none";
            fi.addEventListener("change", () => SiteEdit.onFilePicked(fi));
            document.body.appendChild(fi);
        }

        // observer buat year-grid yang di-render belakangan (async)
        const yg = document.getElementById("yearGrid");
        if (yg && !yg._editObs) {
            yg._editObs = new MutationObserver(() => {
                if (SiteEdit.active) SiteEdit.injectPhotoButtons();
            });
            yg._editObs.observe(yg, { childList: true });
        }
    },

    async loadTexts() {
        const apply = (rows) => {
            rows.forEach(r => {
                const el = document.querySelector(`[data-edit-key="${r.kunci}"]`);
                if (el) {
                    if (el.dataset.editHtml === "true") {
                        el.innerHTML = r.nilai.replace(/\n/g, "<br>");
                    } else {
                        el.textContent = r.nilai;
                    }
                }
                const a = document.querySelector(`[data-edit-href="${r.kunci}"]`);
                if (a) a.setAttribute("href", r.nilai);
            });
        };
        const cached = Cache.get("site_content");
        if (cached) {
            apply(cached);
            getSiteContent().then(fresh => {
                if (JSON.stringify(fresh) !== JSON.stringify(cached)) {
                    Cache.set("site_content", fresh);
                    apply(fresh);
                }
            }).catch(() => {});
            return;
        }
        try {
            const rows = await getSiteContent();
            Cache.set("site_content", rows);
            apply(rows);
        } catch (err) {
            console.warn("Gagal load site_content:", err.message);
        }
    },

    toggle(on) {
        // Nyalakan edit-mode cuma boleh super_admin
        if (on && !((typeof OsisAuth.isSuper === "function") && OsisAuth.isSuper())) {
            if (typeof showToast === "function") showToast("Mode edit khusus super admin.", "error");
            const main = document.getElementById("editToggle");
            if (main) main.checked = false;
            const moreEdit = document.getElementById("headerMoreEditToggle");
            if (moreEdit) moreEdit.checked = false;
            return;
        }
        SiteEdit.active = !!on;
        document.body.classList.toggle("edit-mode", SiteEdit.active);

        const els = document.querySelectorAll("[data-edit-key]");
        els.forEach(el => {
            el.contentEditable = SiteEdit.active ? "true" : "false";
            el.spellcheck = false;
        });

        // sync checkbox titik tiga
        const moreEdit = document.getElementById("headerMoreEditToggle");
        const main = document.getElementById("editToggle");
        if (moreEdit && main) moreEdit.checked = SiteEdit.active;
        if (main) main.checked = SiteEdit.active;

        if (SiteEdit.active) {
            SiteEdit.injectPhotoButtons();
            showToast("Edit mode aktif — klik teks/foto buat ubah", "info");
            try {
                if (window.Notice && Notice.show) Notice.show("editmode", {
                    text: "Sedang edit mode — klik teks/foto buat ubah",
                    icon: "fa-solid fa-pen",
                    type: "yellow",
                });
            } catch {}
            // Kabari kalau user sama sekali tidak punya hak kendali edit
            try {
                const adaHak = ["site", "anggota", "prestasi", "kegiatan", "galeri", "poster"]
                    .some(h => OsisAuth.bisa && OsisAuth.bisa(h));
                if (!adaHak) showToast("Kamu tidak punya hak kendali edit (hubungi admin).", "error");
            } catch {}
        } else {
            SiteEdit.removePhotoButtons();
            try { if (window.Notice && Notice.hide) Notice.hide("editmode"); } catch {}
        }
        HeaderMore.refresh();
        if (typeof NavAtur !== "undefined" && NavAtur.refresh) NavAtur.refresh();
        if (typeof Prestasi !== "undefined" && Prestasi.render) Prestasi.render();
        if (typeof Kegiatan !== "undefined" && Kegiatan.render) Kegiatan.render();
        if (typeof Galeri !== "undefined" && Galeri.render) Galeri.render();
        if (typeof Poster !== "undefined" && Poster.render) Poster.render();
        if (typeof Arsip !== "undefined" && Arsip.render) Arsip.render();
        if (typeof Prestasi !== "undefined" && Prestasi.cekLogin) Prestasi.cekLogin();
        if (typeof Kegiatan !== "undefined" && Kegiatan.cekLogin) Kegiatan.cekLogin();
        if (typeof Galeri !== "undefined" && Galeri.cekLogin) Galeri.cekLogin();
        if (typeof Poster !== "undefined" && Poster.cekLogin) Poster.cekLogin();
        if (typeof Arsip !== "undefined" && Arsip.cekLogin) Arsip.cekLogin();
        // Aspirasi & lagu: tombol edit/hapus admin cuma tampil pas edit mode,
        // jadi daftarnya harus di-render ulang tiap toggle.
        if (typeof Aspirasi !== "undefined" && Aspirasi.muatPesan) Aspirasi.muatPesan();
        if (typeof Lagu !== "undefined" && Lagu.muatDaftar) Lagu.muatDaftar();
        // Keluar edit mode di tengah sesi edit form → batalkan biar form balik normal
        if (!SiteEdit.active) {
            if (typeof Aspirasi !== "undefined" && Aspirasi.editingId) Aspirasi.batalEdit();
            if (typeof Lagu !== "undefined" && Lagu.editingId) Lagu.batalEdit();
        }
    },

    // Save pas selesai ngetik (blur)
    async handleBlur(e) {
        const el = e.target.closest("[data-edit-key]");
        if (!el || !SiteEdit.active) return;
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        const key = el.dataset.editKey;
        const isHtml = el.dataset.editHtml === "true";
        const val = isHtml ? el.innerHTML.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "").trim() : el.textContent.trim();
        // untuk html, simpen innerText aja biar simpel — nanti dirender \n->br
        const simpanVal = isHtml ? el.innerText.trim() : el.textContent.trim();
        if (!key) return;
        if (typeof Outbox !== "undefined" && Outbox.offline()) {
            try {
                await Outbox.enqueue({ modul: "siteteks", op: "create",
                    label: "Teks: " + key,
                    payload: { kunci: key, nilai: simpanVal },
                    files: [], cacheKeys: ["site_content"] });
            } catch (e) { showToast(e.message, "error"); return; }
            const cached0 = Cache.get("site_content") || [];
            const idx0 = cached0.findIndex(r => r.kunci === key);
            if (idx0 >= 0) cached0[idx0].nilai = simpanVal;
            else cached0.push({ kunci: key, nilai: simpanVal });
            Cache.set("site_content", cached0);
            Outbox.toastAntre();
            return;
        }
        try {
            await saveSiteText(u.id, key, simpanVal);
            // update cache biar instant next load
            const cached = Cache.get("site_content") || [];
            const idx = cached.findIndex(r => r.kunci === key);
            if (idx >= 0) cached[idx].nilai = simpanVal;
            else cached.push({ kunci: key, nilai: simpanVal });
            Cache.set("site_content", cached);
            showToast("Tersimpan: " + key, "success");
        } catch (err) {
            console.error(err);
            if (typeof Outbox !== "undefined" && await Outbox.enqueueOnNetErr(err, { modul: "siteteks", op: "create",
                    label: "Teks: " + key, payload: { kunci: key, nilai: simpanVal },
                    files: [], cacheKeys: ["site_content"] })) {
                const cached0 = Cache.get("site_content") || [];
                const idx0 = cached0.findIndex(r => r.kunci === key);
                if (idx0 >= 0) cached0[idx0].nilai = simpanVal;
                else cached0.push({ kunci: key, nilai: simpanVal });
                Cache.set("site_content", cached0);
                Outbox.toastAntre();
                return;
            }
            showToast("Gagal simpan " + key, "error");
        }
    },

    // ============ FOTO ============
    injectPhotoButtons() {
        // static foto: [data-foto] — skip logo header (ngikut hero)
        document.querySelectorAll("[data-foto]").forEach(el => {
            if (el.closest(".top-nav")) return;
            const parent = el.closest(".hero-logo, .logo-box, .pembina-photo, .prestasi-card, .bento-grid .item") || el.parentElement;
            if (!parent) return;
            if (parent.querySelector(".photo-edit-btn")) return;
            if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
            const btn = document.createElement("button");
            btn.className = "photo-edit-btn";
            btn.type = "button";
            btn.title = "Ganti foto";
            btn.innerHTML = '<i class="fa-solid fa-camera"></i>';
            btn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                ev.preventDefault();
                SiteEdit.fileTarget = { type: "web_foto", key: el.dataset.foto };
                document.getElementById("siteEditFileInput").click();
            });
            parent.appendChild(btn);
        });

        // year-grid (dinamis): tiap .year-card
        document.querySelectorAll(".year-card").forEach(card => {
            if (card.querySelector(".photo-edit-btn")) return;
            const tahun = card.getAttribute("onclick")?.match(/\d{4}/)?.[0];
            if (!tahun) return;
            card.style.position = "relative";
            const btn = document.createElement("button");
            btn.className = "photo-edit-btn";
            btn.type = "button";
            btn.title = "Ganti foto angkatan " + tahun;
            btn.innerHTML = '<i class="fa-solid fa-camera"></i>';
            btn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                SiteEdit.fileTarget = { type: "pimpinan", tahun: tahun };
                document.getElementById("siteEditFileInput").click();
            });
            card.appendChild(btn);
        });

        // prestasi & kegiatan sekarang DB-driven (prestasi.js/kegiatan.js handle sendiri)

        // kontak social: edit href + handle
        document.querySelectorAll(".social-card").forEach(card => {
            if (card.querySelector(".social-edit-btn")) return;
            card.style.position = "relative";
            // cegah navigasi pas edit mode
            card.addEventListener("click", (e) => {
                if (SiteEdit.active) { e.preventDefault(); e.stopPropagation(); }
            });
            const btn = document.createElement("button");
            btn.className = "photo-edit-btn social-edit-btn";
            btn.type = "button";
            btn.title = "Edit kontak";
            btn.innerHTML = '<i class="fa-solid fa-pen"></i>';
            btn.addEventListener("click", async (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                const handleEl = card.querySelector("[data-edit-key]");
                const urlKey = card.dataset.editHref;
                const handleKey = handleEl ? handleEl.dataset.editKey : null;
                const curUrl = card.getAttribute("href") || "";
                const curHandle = handleEl ? handleEl.textContent.trim() : "";
                const result = await showPopup("Edit kontak", "form", {
                    title: "Edit Social Media",
                    fields: [
                        { name: "url", label: "URL", type: "text", placeholder: "https://...", value: curUrl },
                        { name: "handle", label: "Teks handle", type: "text", placeholder: "@...", value: curHandle }
                    ]
                });
                if (!result) return;
                const newUrl = (result.url || "").trim();
                const newHandle = (result.handle || "").trim();
                if (!newUrl || !newHandle) { showToast("URL & handle wajib diisi", "error"); return; }
                card.setAttribute("href", newUrl);
                if (handleEl) handleEl.textContent = newHandle;
                const u = OsisAuth.getUser && OsisAuth.getUser();
                if (!u || u.mode !== "osis") { showToast("Preview diupdate (login OSIS buat simpan permanen)", "info"); return; }
                try {
                    if (urlKey) await saveSiteText(u.id, urlKey, newUrl);
                    if (handleKey) await saveSiteText(u.id, handleKey, newHandle);
                    const cached2 = Cache.get("site_content") || [];
                    if (urlKey) {
                        const i = cached2.findIndex(r => r.kunci === urlKey);
                        if (i >= 0) cached2[i].nilai = newUrl; else cached2.push({ kunci: urlKey, nilai: newUrl });
                    }
                    if (handleKey) {
                        const j = cached2.findIndex(r => r.kunci === handleKey);
                        if (j >= 0) cached2[j].nilai = newHandle; else cached2.push({ kunci: handleKey, nilai: newHandle });
                    }
                    Cache.set("site_content", cached2);
                    showToast("Kontak diperbarui!", "success");
                } catch (err) {
                    console.error(err);
                    showToast("Gagal simpan kontak", "error");
                }
            });
            card.appendChild(btn);
        });
    },


    injectModalFotoButtons(modal, tahun) {
        // foto pimpinan & angkatan di dalam popup — overlay kamera kecil
        modal.querySelectorAll(".pimp-photo, .struktur-foto").forEach(wrap => {
            if (wrap.querySelector(".photo-edit-btn")) return;
            if (getComputedStyle(wrap).position === "static") wrap.style.position = "relative";
            const btn = document.createElement("button");
            btn.className = "photo-edit-btn";
            btn.type = "button";
            btn.title = "Ganti foto";
            btn.innerHTML = '<i class="fa-solid fa-camera"></i>';
            let field = "foto_angkatan";
            if (wrap.classList.contains("pimp-photo")) {
                const all = modal.querySelectorAll(".pimp-photo");
                if (wrap === all[0]) field = "ketua_foto";
                else if (wrap === all[1]) field = "wakil_foto";
            }
            btn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                SiteEdit.fileTarget = { type: "pimpinan_modal", tahun: String(tahun), field };
                document.getElementById("siteEditFileInput").click();
            });
            wrap.appendChild(btn);
            SiteEdit.tambahTombolHapusPimpinan(wrap, tahun, field);
        });
        // foto anggota di dalam popup — tombol trash kecil di pojok foto
        modal.querySelectorAll(".anggota-chip[data-anggota-id] .anggota-photo").forEach(av => {
            const chip = av.closest(".anggota-chip");
            if (!chip || av.querySelector(".anggota-photo-del")) return;
            const kunci = "id:" + chip.dataset.anggotaId;
            if (!av.querySelector("img")) return; // tidak ada foto = tidak perlu tombol hapus
            const del = document.createElement("button");
            del.type = "button";
            del.className = "anggota-photo-del";
            del.title = "Hapus foto";
            del.setAttribute("aria-label", "Hapus foto");
            del.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
            del.addEventListener("click", (ev) => {
                ev.stopPropagation();
                SiteEdit.hapusFotoAnggota(tahun, kunci);
            });
            av.appendChild(del);
        });
    },

    // Tombol trash untuk foto pimpinan/angkatan (dibuat sekali, tampil kalau ada foto)
    tambahTombolHapusPimpinan(wrap, tahun, field) {
        if (!wrap || wrap.querySelector(".photo-del-btn")) return;
        const del = document.createElement("button");
        del.className = "photo-del-btn";
        del.type = "button";
        del.title = "Hapus foto";
        del.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
        del.addEventListener("click", (ev) => {
            ev.stopPropagation();
            SiteEdit.hapusFotoPimpinan(tahun, field);
        });
        wrap.appendChild(del);
        SiteEdit.tampilTombolHapusPimpinan(wrap, tahun, field);
    },

    tampilTombolHapusPimpinan(wrap, tahun, field) {
        const scope = wrap || document.querySelector(".struktur-modal");
        if (!scope) return;
        const del = scope.querySelector(".photo-del-btn");
        if (!del) return;
        const key = String(tahun);
        const pending = (SiteEdit.pendingModalFotos[key] || {})[field];
        const img = (wrap || scope).querySelector("img");
        // pending "" = baru dihapus; ada img + tidak dihapus = ada foto
        const ada = pending ? true : (pending === "" ? false : !!(img && img.getAttribute("src")));
        del.style.display = ada ? "" : "none";
    },

    async hapusFotoPimpinan(tahun, field) {
        const key = String(tahun);
        const label = field === "ketua_foto" ? "foto Ketua OSIS"
            : field === "wakil_foto" ? "foto Wakil Ketua OSIS" : "foto angkatan";
        let yakin = true;
        try {
            if (typeof showPopup === "function")
                yakin = await showPopup("Hapus " + label + "?", "confirm");
        } catch {}
        if (!yakin) return;
        // File yang baru diupload tapi belum kesimpan (pending) langsung dibersihkan
        const lamaPending = (SiteEdit.pendingModalFotos[key] || {})[field];
        if (lamaPending) {
            try { await hapusFotoStorage(lamaPending); } catch {}
        }
        if (!SiteEdit.pendingModalFotos[key]) SiteEdit.pendingModalFotos[key] = {};
        SiteEdit.pendingModalFotos[key][field] = ""; // "" = dihapus eksplisit (bedakan dari "belum diubah")
        const modal = document.querySelector(".struktur-modal");
        if (modal) {
            let img = null, wrap = null;
            if (field === "ketua_foto") { wrap = modal.querySelectorAll(".pimp-photo")[0]; }
            else if (field === "wakil_foto") { wrap = modal.querySelectorAll(".pimp-photo")[1]; }
            else { wrap = modal.querySelector(".struktur-foto"); }
            if (wrap) {
                img = wrap.querySelector("img");
                if (img) img.remove();
                SiteEdit.tampilTombolHapusPimpinan(wrap, tahun, field);
            }
        }
        if (typeof showToast === "function")
            showToast("Foto dihapus (tersimpan pas popup ditutup)", "info");
    },

    // Hapus foto anggota di popup angkatan (edit mode). File baru yang belum
    // kesimpan langsung dibersihkan; foto asli dibersihkan pas autosave.
    async hapusFotoAnggota(tahun, kunci) {
        let yakin = true;
        try {
            if (typeof showPopup === "function")
                yakin = await showPopup("Hapus foto anggota ini?", "confirm");
        } catch {}
        if (!yakin) return;
        const lamaPending = SiteEdit.pendingAnggotaFotos[kunci];
        if (lamaPending) {
            try { await hapusFotoStorage(lamaPending); } catch {}
        }
        SiteEdit.pendingAnggotaFotos[kunci] = ""; // "" = dihapus eksplisit
        const modal = document.querySelector(".struktur-modal");
        if (modal) {
            let chip = null;
            if (kunci.startsWith("id:")) {
                chip = modal.querySelector(`.anggota-chip[data-anggota-id="${kunci.slice(3)}"]`);
            } else if (kunci.startsWith("temp:")) {
                chip = modal.querySelector(`.anggota-chip[data-temp-key="${kunci.slice(5)}"]`);
            }
            const av = chip && chip.querySelector(".anggota-photo");
            if (av) {
                const img = av.querySelector("img");
                if (img) img.remove();
                av.classList.add("kosong");
                if (!av.querySelector(".anggota-inisial")) {
                    const nama = chip.querySelector('[data-field="nama"]');
                    const kata = String((nama && nama.textContent) || "?").trim().split(/\s+/).filter(Boolean);
                    const inisial = ((kata[0] && kata[0][0]) || "?") + ((kata.length > 1 && kata[kata.length - 1][0]) || "");
                    const sp = document.createElement("span");
                    sp.className = "anggota-inisial";
                    sp.textContent = inisial.toUpperCase();
                    av.prepend(sp);
                }
                const del = av.querySelector(".anggota-photo-del");
                if (del) del.remove();
            }
        }
        if (typeof showToast === "function")
            showToast("Foto dihapus (tersimpan pas popup ditutup)", "info");
    },

    async savePopup(tahun, modal) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        const key = String(tahun);
        const lama = (typeof Home !== "undefined" && Home.cachePimpinan) ? Home.cachePimpinan[key] || {} : {};
        const ketuaEl = modal.querySelector('[data-pimp-field="ketua_nama"]');
        const wakilEl = modal.querySelector('[data-pimp-field="wakil_nama"]');
        const ketuaNama = ketuaEl ? ketuaEl.textContent.trim() : (lama.ketua_nama || "");
        const wakilNama = wakilEl ? wakilEl.textContent.trim() : (lama.wakil_nama || "");
        const pending = SiteEdit.pendingModalFotos[key] || {};
        // Pakai key-presence (bukan ||) biar "" = "dihapus eksplisit" terbaca
        // sebagai perubahan, bukan fallback ke foto lama.
        const adaFoto = (f) => Object.prototype.hasOwnProperty.call(pending, f);
        const ketuaFoto = adaFoto("ketua_foto") ? (pending.ketua_foto || "") : (lama.ketua_foto || "");
        const wakilFoto = adaFoto("wakil_foto") ? (pending.wakil_foto || "") : (lama.wakil_foto || "");
        const fotoAngkatan = adaFoto("foto_angkatan") ? (pending.foto_angkatan || "") : (lama.foto_angkatan || "");

        const pimpChanged = ketuaNama !== (lama.ketua_nama || "") || wakilNama !== (lama.wakil_nama || "") || adaFoto("ketua_foto") || adaFoto("wakil_foto") || adaFoto("foto_angkatan");

        const anggotaEls = modal.querySelectorAll(".anggota-chip[data-anggota-id]");
        const saves = [];
        const fotoLamaBuang = []; // foto asli yang keganti/dihapus — dibersihkan pas save sukses
        anggotaEls.forEach(chip => {
            const id = chip.dataset.anggotaId;
            const orig = ((typeof Home !== "undefined" && Home.cacheAnggota && Home.cacheAnggota[key]) || []).find(a => String(a.id) === String(id));
            if (!orig) return;
            const namaEl = chip.querySelector('[data-field="nama"]');
            const jabEl = chip.querySelector('[data-field="jabatan"]');
            const nama = namaEl ? namaEl.textContent.trim() : orig.nama;
            const jabatan = jabEl ? jabEl.textContent.trim() : orig.jabatan;
            const kunciFoto = "id:" + id;
            const adaFotoBaru = Object.prototype.hasOwnProperty.call(SiteEdit.pendingAnggotaFotos, kunciFoto);
            const fotoPending = SiteEdit.pendingAnggotaFotos[kunciFoto];
            const fotoBaru = adaFotoBaru ? (fotoPending || "") : (orig.foto || "");
            if (nama !== orig.nama || jabatan !== orig.jabatan || (adaFotoBaru && fotoBaru !== (orig.foto || ""))) {
                saves.push(updatePengurus(parseInt(id, 10), { nama, jabatan, urutan: orig.urutan, foto: fotoBaru }));
                if (adaFotoBaru && orig.foto && orig.foto !== fotoBaru) fotoLamaBuang.push(orig.foto);
            }
        });

        // anggota baru (temp) — yang ditambah via + Tambah anggota
        const tempChips = modal.querySelectorAll('.anggota-chip[data-temp="true"]');
        tempChips.forEach(chip => {
            const nama = chip.querySelector('[data-field="nama"]')?.textContent.trim() || "";
            const jabatan = chip.querySelector('[data-field="jabatan"]')?.textContent.trim() || "";
            if (!nama || !jabatan) return;
            const fotoTemp = SiteEdit.pendingAnggotaFotos["temp:" + (chip.dataset.tempKey || "")] || "";
            saves.push(tambahPengurus({ tahun: parseInt(tahun, 10), nama, jabatan, urutan: 99, foto: fotoTemp }));
        });

        // anggota yang di-X — dieksekusi bareng autosave pas popup ditutup
        const hapusIds = [...(SiteEdit.pendingHapusAnggota[key] || [])];
        const hapusPromises = hapusIds.map(id => hapusPengurus(parseInt(id, 10)));

        const promises = [];
        if (pimpChanged) {
            promises.push(
                simpanPimpinan({ tahun: parseInt(tahun, 10), ketua_nama: ketuaNama, wakil_nama: wakilNama, ketua_foto: ketuaFoto, wakil_foto: wakilFoto, foto_angkatan: fotoAngkatan }).then(() => {
                    if (typeof Home !== "undefined") {
                        Home.cachePimpinan[key] = { ...(lama || {}), tahun: parseInt(tahun, 10), ketua_nama: ketuaNama, wakil_nama: wakilNama, ketua_foto: ketuaFoto, wakil_foto: wakilFoto, foto_angkatan: fotoAngkatan };
                        Cache.set("pimpinan", Object.values(Home.cachePimpinan));
                        const cardImg = document.querySelector(`.year-card[onclick*="${tahun}"] img`);
                        if (cardImg && fotoAngkatan) cardImg.src = getFoto(fotoAngkatan);
                    }
                    // hapus file lama yang keganti ATAU dihapus eksplisit ("")
                    if (adaFoto("ketua_foto") && lama.ketua_foto && pending.ketua_foto !== lama.ketua_foto) { hapusFotoStorage(lama.ketua_foto).catch(()=>{}); }
                    if (adaFoto("wakil_foto") && lama.wakil_foto && pending.wakil_foto !== lama.wakil_foto) { hapusFotoStorage(lama.wakil_foto).catch(()=>{}); }
                    if (adaFoto("foto_angkatan") && lama.foto_angkatan && pending.foto_angkatan !== lama.foto_angkatan) { hapusFotoStorage(lama.foto_angkatan).catch(()=>{}); }
                })
            );
        }
        // anggota saves will update cache via .then? updateAnggota already did, but cache not refreshed — we push and also update cache after
        saves.forEach(p => promises.push(p.then(() => {
            // refresh cache entry for that anggota is already handled by saves mapping? update cache manually
        })));
        hapusPromises.forEach(p => promises.push(p));

        if (promises.length === 0) {
            delete SiteEdit.pendingModalFotos[key];
            delete SiteEdit.pendingHapusAnggota[key];
            delete SiteEdit.pendingHapusFotoAnggota[key];
            SiteEdit.pendingAnggotaFotos = {};
            return;
        }
        try {
            await Promise.all(promises);
            // bersihkan file foto anggota yang keganti/dihapus (best-effort)
            fotoLamaBuang.forEach((p) => { try { hapusFotoStorage(p).catch(()=>{}); } catch {} });
            ((SiteEdit.pendingHapusFotoAnggota[key]) || []).forEach((p) => { try { hapusFotoStorage(p).catch(()=>{}); } catch {} });
            delete SiteEdit.pendingHapusFotoAnggota[key];
            // refresh anggota cache from DB biar urutan konsisten
            if ((saves.length > 0 || hapusPromises.length > 0) && typeof supa !== "undefined") {
                try {
                    const { data } = await supa.from("pengurus").select("*").eq("tahun", parseInt(tahun, 10)).order("urutan");
                    if (typeof Home !== "undefined") Home.cacheAnggota[key] = data || [];
                } catch (e) {}
            } else if (hapusPromises.length > 0 && typeof Home !== "undefined" && Home.cacheAnggota[key]) {
                // fallback kalau supa tidak ada: filter cache lokal
                Home.cacheAnggota[key] = Home.cacheAnggota[key].filter(a => !hapusIds.includes(String(a.id)) && !hapusIds.includes(a.id));
            }
            delete SiteEdit.pendingModalFotos[key];
            delete SiteEdit.pendingHapusAnggota[key];
            SiteEdit.pendingAnggotaFotos = {};
            showToast("Perubahan tersimpan", "success");
        } catch (err) {
            console.error(err);
            showToast("Gagal simpan: " + err.message, "error");
        }
    },

    removePhotoButtons() {
        document.querySelectorAll(".photo-edit-btn, .photo-del-btn, .anggota-photo-del, .edit-del-btn, .edit-add-btn, .up-slot-kegiatan").forEach(b => b.remove());
    },


    async savePimpinan(tahun) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        const lama = (typeof Home !== "undefined" && Home.cachePimpinan) ? Home.cachePimpinan[String(tahun)] || {} : {};
        let ketuaFoto = lama.ketua_foto || "";
        let wakilFoto = lama.wakil_foto || "";
        let fotoAngkatan = lama.foto_angkatan || "";
        if (typeof Outbox !== "undefined" && Outbox.offline()) {
            const __nmK = document.getElementById(`pimpKetuaNama-${tahun}`)?.value.trim() || "";
            const __nmW = document.getElementById(`pimpWakilNama-${tahun}`)?.value.trim() || "";
            const __fl = [];
            const __kf = document.getElementById(`pimpKetuaFile-${tahun}`)?.files[0];
            const __wf = document.getElementById(`pimpWakilFile-${tahun}`)?.files[0];
            const __af = document.getElementById(`pimpAngkatanFile-${tahun}`)?.files[0];
            if (__kf) __fl.push({ slot: "ketua_foto", file: __kf, name: __kf.name, type: __kf.type });
            if (__wf) __fl.push({ slot: "wakil_foto", file: __wf, name: __wf.name, type: __wf.type });
            if (__af) __fl.push({ slot: "foto_angkatan", file: __af, name: __af.name, type: __af.type });
            try {
                await Outbox.enqueue({ modul: "pimpinan", op: "update",
                    label: "Pengurus " + tahun,
                    payload: { tahun: parseInt(tahun, 10), ketua_nama: __nmK, wakil_nama: __nmW,
                        existing: { ketua_foto: ketuaFoto, wakil_foto: wakilFoto, foto_angkatan: fotoAngkatan } },
                    files: __fl, cacheKeys: ["pimpinan"] });
            } catch (e) { showToast(e.message, "error"); return; }
            Outbox.toastAntre();
            return;
        }
        try {
            const ketuaFile = document.getElementById(`pimpKetuaFile-${tahun}`)?.files[0];
            if (ketuaFile) {
                const ext = ((ketuaFile.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg").slice(0, 8);
                const p = `pimpinan/ketos${tahun}-${Date.now()}.${ext}`;
                await uploadFotoStorage(ketuaFile, p);
                ketuaFoto = p;
            }
            const wakilFile = document.getElementById(`pimpWakilFile-${tahun}`)?.files[0];
            if (wakilFile) {
                const ext = ((wakilFile.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg").slice(0, 8);
                const p = `pimpinan/waketos${tahun}-${Date.now()}.${ext}`;
                await uploadFotoStorage(wakilFile, p);
                wakilFoto = p;
            }
            const angFile = document.getElementById(`pimpAngkatanFile-${tahun}`)?.files[0];
            if (angFile) {
                const ext = ((angFile.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg").slice(0, 8);
                const p = `angkatan/foto-${tahun}-${Date.now()}.${ext}`;
                await uploadFotoStorage(angFile, p);
                fotoAngkatan = p;
            }
            const ketuaNama = document.getElementById(`pimpKetuaNama-${tahun}`)?.value.trim() || "";
            const wakilNama = document.getElementById(`pimpWakilNama-${tahun}`)?.value.trim() || "";
            await simpanPimpinan({ tahun: parseInt(tahun,10), ketua_nama: ketuaNama, wakil_nama: wakilNama, ketua_foto: ketuaFoto, wakil_foto: wakilFoto, foto_angkatan: fotoAngkatan });
            if (typeof Home !== "undefined") {
                Home.cachePimpinan[String(tahun)] = { tahun: parseInt(tahun,10), ketua_nama: ketuaNama, wakil_nama: wakilNama, ketua_foto: ketuaFoto, wakil_foto: wakilFoto, foto_angkatan: fotoAngkatan };
                // update year card preview
                const card = document.querySelector(`.year-card[onclick*="${tahun}"] img`);
                if (card && fotoAngkatan) card.src = getFoto(fotoAngkatan);
            }
            showToast("Pimpinan tersimpan!", "success");
            Home.tutupModal(true);
        } catch (err) {
            console.error(err);
            showToast("Gagal simpan: " + err.message, "error");
        }
    },

    async saveAnggota(id, tahun) {
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") return;
        const row = document.querySelector(`.anggota-chip[data-anggota-id="${id}"]`);
        if (!row) return;
        const nama = row.querySelector('[data-field="nama"]')?.value.trim() || "";
        const jabatan = row.querySelector('[data-field="jabatan"]')?.value.trim() || "";
        const urutan = parseInt(row.querySelector('[data-field="urutan"]')?.value, 10) || 99;
        if (!nama || !jabatan) { showToast("Nama & jabatan wajib diisi", "error"); return; }
        if (typeof Outbox !== "undefined" && Outbox.offline()) {
            try {
                await Outbox.enqueue({ modul: "pengurus", op: "update",
                    label: "Ubah pengurus: " + String(nama).slice(0, 42),
                    payload: { id, tahun: parseInt(tahun, 10), nama, jabatan, urutan },
                    files: [], cacheKeys: ["pengurus"] });
            } catch (e) { showToast(e.message, "error"); return; }
            Outbox.toastAntre();
            return;
        }
        try {
            await updatePengurus(id, { nama, jabatan, urutan });
            // update cache
            if (typeof Home !== "undefined" && Home.cacheAnggota[String(tahun)]) {
                const list = Home.cacheAnggota[String(tahun)];
                const idx = list.findIndex(a => String(a.id) === String(id));
                if (idx >= 0) list[idx] = { ...list[idx], nama, jabatan, urutan };
                list.sort((a,b) => (a.urutan||99)-(b.urutan||99));
            }
            showToast("Anggota diperbarui", "success");
            Home.tutupModal(true);
            Home.tahunAktif = null;
            Home.bukaModal(tahun);
        } catch (err) {
            console.error(err);
            showToast("Gagal update: " + err.message, "error");
        }
    },

    async deleteAnggota(id, tahun) {
        const yakin = await showPopup("Hapus anggota ini?", "confirm");
        if (!yakin) return;
        try {
            await hapusPengurus(id);
            if (typeof Home !== "undefined" && Home.cacheAnggota[String(tahun)]) {
                Home.cacheAnggota[String(tahun)] = Home.cacheAnggota[String(tahun)].filter(a => String(a.id) !== String(id));
            }
            showToast("Anggota dihapus", "success");
            Home.tutupModal(true);
            Home.tahunAktif = null;
            Home.bukaModal(tahun);
        } catch (err) {
            console.error(err);
            showToast("Gagal hapus: " + err.message, "error");
        }
    },

    async addAnggota(tahun) {
        const nama = document.getElementById(`newAnggotaNama-${tahun}`)?.value.trim() || "";
        const jabatan = document.getElementById(`newAnggotaJabatan-${tahun}`)?.value.trim() || "";
        const urutan = parseInt(document.getElementById(`newAnggotaUrutan-${tahun}`)?.value, 10) || 99;
        if (!nama || !jabatan) { showToast("Nama & jabatan wajib diisi", "error"); return; }
        try {
            await tambahPengurus({ tahun: parseInt(tahun,10), nama, jabatan, urutan });
            // update cache: fetch ulang atau push
            if (typeof Home !== "undefined") {
                if (!Home.cacheAnggota[String(tahun)]) Home.cacheAnggota[String(tahun)] = [];
                // id belum tau, reload dari DB biar akurat
                const { data } = await supa.from("pengurus").select("*").eq("tahun", parseInt(tahun,10)).order("urutan");
                Home.cacheAnggota[String(tahun)] = data || [];
            }
            showToast("Anggota ditambah!", "success");
            Home.tutupModal(true);
            Home.tahunAktif = null;
            Home.bukaModal(tahun);
        } catch (err) {
            console.error(err);
            showToast("Gagal tambah: " + err.message, "error");
        }
    },

    // Hapus chip inline (tombol X di edit mode). Chip langsung hilang dari
    // tampilan, hapus permanen dieksekusi bareng autosave pas popup ditutup.
    hapusChipInline(e, id, tahun) {
        if (e) { e.stopPropagation(); e.preventDefault(); }
        const btn = e && e.target && e.target.closest ? e.target.closest(".chip-x") : null;
        const chip = btn ? btn.closest(".anggota-chip") : document.querySelector(`.anggota-chip[data-anggota-id="${id}"]`);
        if (!chip) return;
        // chip temp (belum kesimpan) — buang dari DOM + bersihkan foto pendingnya
        if (chip.dataset.temp === "true") {
            const kunciTemp = "temp:" + (chip.dataset.tempKey || "");
            const pathTemp = SiteEdit.pendingAnggotaFotos[kunciTemp];
            if (pathTemp) { try { hapusFotoStorage(pathTemp).catch(()=>{}); } catch {} }
            delete SiteEdit.pendingAnggotaFotos[kunciTemp];
            chip.remove();
            return;
        }
        const key = String(tahun);
        if (!SiteEdit.pendingHapusAnggota[key]) SiteEdit.pendingHapusAnggota[key] = new Set();
        SiteEdit.pendingHapusAnggota[key].add(String(id));
        // foto asli anggota yang dihapus ikut dibersihkan pas save sukses
        try {
            const orig = ((typeof Home !== "undefined" && Home.cacheAnggota && Home.cacheAnggota[key]) || []).find(a => String(a.id) === String(id));
            if (orig && orig.foto) {
                if (!SiteEdit.pendingHapusFotoAnggota[key]) SiteEdit.pendingHapusFotoAnggota[key] = [];
                SiteEdit.pendingHapusFotoAnggota[key].push(orig.foto);
            }
        } catch {}
        // foto pending anggota ini ikut dibuang (tidak jadi disimpan)
        const pathPending = SiteEdit.pendingAnggotaFotos["id:" + id];
        if (pathPending) { try { hapusFotoStorage(pathPending).catch(()=>{}); } catch {} }
        delete SiteEdit.pendingAnggotaFotos["id:" + id];
        chip.remove();
        if (typeof showToast === "function") showToast("Dihapus (tersimpan pas popup ditutup)", "info");
    },

    tambahAnggotaInline(tahun) {
        const modal = document.querySelector(`.struktur-modal[data-tahun="${tahun}"]`);
        const grid = modal ? modal.querySelector(".anggota-grid") : document.querySelector(".anggota-grid");
        if (!grid) return;
        const tempKey = `t${Date.now()}`;
        const chip = document.createElement("div");
        chip.className = "anggota-chip";
        chip.dataset.temp = "true";
        chip.dataset.tempKey = tempKey;
        chip.innerHTML = `
            <button type="button" class="chip-x" title="Batal" aria-label="Batal">×</button>
            <div class="anggota-photo kosong"><span class="anggota-inisial">?</span><button type="button" class="anggota-cam" onclick="event.stopPropagation();SiteEdit.pilihFotoAnggota(event,${tahun},'temp:${tempKey}')" title="Tambah foto" aria-label="Tambah foto"><i class="fa-solid fa-camera"></i></button></div>
            <div class="anggota-info"><b contenteditable="true" spellcheck="false" data-field="nama" data-ph="Nama"></b><span contenteditable="true" spellcheck="false" data-field="jabatan" data-ph="Jabatan"></span></div>
        `;
        chip.querySelector(".chip-x").addEventListener("click", (ev) => {
            ev.stopPropagation(); ev.preventDefault(); chip.remove();
            const path = SiteEdit.pendingAnggotaFotos["temp:" + tempKey];
            delete SiteEdit.pendingAnggotaFotos["temp:" + tempKey];
            if (path && typeof hapusFotoStorage === "function") hapusFotoStorage(path).catch(() => {});
        });
        const tambahBtn = grid.querySelector(".anggota-chip.tambah");
        if (tambahBtn) grid.insertBefore(chip, tambahBtn);
        else grid.appendChild(chip);
        const first = chip.querySelector('[data-field="nama"]');
        if (first) first.focus();
    },

    // Pilih foto anggota di popup angkatan (edit mode). Disimpan pending,
    // dieksekusi bareng autosave pas popup ditutup (lihat savePopup).
    pilihFotoAnggota(e, tahun, kunci) {
        if (e) { e.stopPropagation(); e.preventDefault(); }
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") {
            showToast("Cuma OSIS yang bisa ganti foto", "error");
            return;
        }
        SiteEdit.fileTarget = { type: "anggota_modal", tahun: String(tahun), kunci: String(kunci) };
        document.getElementById("siteEditFileInput").click();
    },

    async onFilePicked(input) {
        const file = input.files && input.files[0];
        input.value = "";
        const target = SiteEdit.fileTarget;
        SiteEdit.fileTarget = null;
        if (!file || !target) return;
        if (!file.type.startsWith("image/")) {
            showToast("File harus gambar!", "error");
            return;
        }
        const u = OsisAuth.getUser && OsisAuth.getUser();
        if (!u || u.mode !== "osis") {
            showToast("Cuma OSIS yang bisa ganti foto", "error");
            return;
        }

        const ext = ((file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg").slice(0, 8);
        try {
            if (target.type === "web_foto") {
                const oldPath = FotoWeb.map[target.key];
                if (typeof Outbox !== "undefined" && Outbox.offline()) {
                    try {
                        await Outbox.enqueue({ modul: "webfoto", op: "create",
                            label: "Foto: " + target.key,
                            payload: { kunci: target.key, existingPath: oldPath || "" },
                            files: [{ slot: "foto", file, name: file.name, type: file.type }],
                            cacheKeys: ["web_foto"] });
                    } catch (e) { showToast(e.message, "error"); return; }
                    try {
                        const urlPrev = URL.createObjectURL(file);
                        document.querySelectorAll(`[data-foto="${target.key}"]`).forEach(el => { el.src = urlPrev; });
                    } catch {}
                    Outbox.toastAntre();
                    return;
                }
                const path = `web/${target.key}-${Date.now()}.${ext}`;
                await uploadFotoStorage(file, path);
                await simpanWebFoto(target.key, path);
                // update cache web_foto
                const wfCache = Cache.get("web_foto") || [];
                const wi = wfCache.findIndex(r => r.kunci === target.key);
                if (wi >= 0) wfCache[wi].path = path; else wfCache.push({ kunci: target.key, path });
                Cache.set("web_foto", wfCache);
                // update UI langsung
                document.querySelectorAll(`[data-foto="${target.key}"]`).forEach(el => {
                    el.src = getFoto(path);
                });
                FotoWeb.map[target.key] = path;
                if (oldPath && oldPath !== path) { try { await hapusFotoStorage(oldPath); } catch {} }
                showToast("Foto diganti!", "success");
            } else if (target.type === "pimpinan") {
                const oldPath = (typeof Home !== "undefined" && Home.cachePimpinan && Home.cachePimpinan[String(target.tahun)]) ? Home.cachePimpinan[String(target.tahun)].foto_angkatan : null;
                if (typeof Outbox !== "undefined" && Outbox.offline()) {
                    const prow = (typeof Home !== "undefined" && Home.cachePimpinan && Home.cachePimpinan[String(target.tahun)]) || {};
                    try {
                        await Outbox.enqueue({ modul: "pimpinan", op: "update",
                            label: "Foto angkatan " + target.tahun,
                            payload: { tahun: parseInt(target.tahun, 10),
                                ketua_nama: prow.ketua_nama || "", wakil_nama: prow.wakil_nama || "",
                                existing: { ketua_foto: prow.ketua_foto || "", wakil_foto: prow.wakil_foto || "",
                                    foto_angkatan: prow.foto_angkatan || "" } },
                            files: [{ slot: "foto_angkatan", file, name: file.name, type: file.type }],
                            cacheKeys: ["pimpinan"] });
                    } catch (e) { showToast(e.message, "error"); return; }
                    try {
                        const urlPrev = URL.createObjectURL(file);
                        const card = document.querySelector(`.year-card[onclick*="${target.tahun}"]`);
                        const img = card && card.querySelector("img");
                        if (img) img.src = urlPrev;
                    } catch {}
                    Outbox.toastAntre();
                    return;
                }
                const path = `angkatan/foto-${target.tahun}-${Date.now()}.${ext}`;
                await uploadFotoStorage(file, path);
                // simpan ke pimpinan (upsert)
                await simpanPimpinan({ tahun: parseInt(target.tahun, 10), foto_angkatan: path });
                if (typeof Home !== "undefined") {
                    if (!Home.cachePimpinan[String(target.tahun)]) Home.cachePimpinan[String(target.tahun)] = { tahun: parseInt(target.tahun, 10) };
                    Home.cachePimpinan[String(target.tahun)].foto_angkatan = path;
                    Cache.set("pimpinan", Object.values(Home.cachePimpinan));
                }
                // update card preview
                const card = document.querySelector(`.year-card[onclick*="${target.tahun}"]`);
                const img = card && card.querySelector("img");
                if (img) img.src = getFoto(path);
                if (oldPath && oldPath !== path) { try { await hapusFotoStorage(oldPath); } catch {} }
                showToast("Foto angkatan diganti!", "success");
            } else if (target.type === "pimpinan_modal") {
                if (typeof Outbox !== "undefined" && Outbox.offline()) {
                    showToast("Ganti foto ini butuh koneksi.", "error");
                    return;
                }
                const tahun = target.tahun;
                const field = target.field;
                let folder, prefix;
                if (field === "ketua_foto") { folder = "pimpinan"; prefix = `ketos${tahun}`; }
                else if (field === "wakil_foto") { folder = "pimpinan"; prefix = `waketos${tahun}`; }
                else { folder = "angkatan"; prefix = `foto-${tahun}`; }
                const path = `${folder}/${prefix}-${Date.now()}.${ext}`;
                await uploadFotoStorage(file, path);
                if (!SiteEdit.pendingModalFotos[tahun]) SiteEdit.pendingModalFotos[tahun] = {};
                SiteEdit.pendingModalFotos[tahun][field] = path;
                const modal = document.querySelector(".struktur-modal");
                if (modal) {
                    let wrap = null;
                    if (field === "ketua_foto") wrap = modal.querySelectorAll(".pimp-photo")[0];
                    else if (field === "wakil_foto") wrap = modal.querySelectorAll(".pimp-photo")[1];
                    else wrap = modal.querySelector(".struktur-foto");
                    if (wrap) {
                        let img = wrap.querySelector("img");
                        if (!img) {
                            img = document.createElement("img");
                            img.alt = "";
                            wrap.prepend(img);
                        }
                        img.src = getFoto(path);
                        SiteEdit.tampilTombolHapusPimpinan(wrap, tahun, field);
                    }
                }
                if (field === "foto_angkatan") {
                    const card = document.querySelector(`.year-card[onclick*="${tahun}"] img`);
                    if (card) card.src = getFoto(path);
                }
                showToast("Foto diganti (tersimpan pas tutup popup)", "success");
            } else if (target.type === "anggota_modal") {
                if (typeof Outbox !== "undefined" && Outbox.offline()) {
                    showToast("Ganti foto ini butuh koneksi.", "error");
                    return;
                }
                const tahun = String(target.tahun);
                const path = `pengurus/anggota-${tahun}-${Date.now()}.${ext}`;
                await uploadFotoStorage(file, path);
                SiteEdit.pendingAnggotaFotos[target.kunci] = path;
                // preview langsung di chip
                const modal = document.querySelector(".struktur-modal");
                if (modal) {
                    let chip = null;
                    if (target.kunci.startsWith("id:")) {
                        chip = modal.querySelector(`.anggota-chip[data-anggota-id="${target.kunci.slice(3)}"]`);
                    } else if (target.kunci.startsWith("temp:")) {
                        chip = modal.querySelector(`.anggota-chip[data-temp-key="${target.kunci.slice(5)}"]`);
                    }
                    const av = chip && chip.querySelector(".anggota-photo");
                    if (av) {
                        av.classList.remove("kosong");
                        const lama = av.querySelector("img, .anggota-inisial");
                        if (lama) lama.remove();
                        const img = document.createElement("img");
                        img.src = getFoto(path);
                        img.alt = "Foto anggota";
                        av.prepend(img);
                        // pastikan tombol hapus ada (habis dihapus lalu ganti foto)
                        if (!av.querySelector(".anggota-photo-del")) {
                            const del = document.createElement("button");
                            del.type = "button";
                            del.className = "anggota-photo-del";
                            del.title = "Hapus foto";
                            del.setAttribute("aria-label", "Hapus foto");
                            del.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
                            const kunciDel = target.kunci, tahunDel = String(target.tahun);
                            del.addEventListener("click", (ev) => {
                                ev.stopPropagation();
                                SiteEdit.hapusFotoAnggota(tahunDel, kunciDel);
                            });
                            av.appendChild(del);
                        }
                    }
                }
                showToast("Foto diganti (tersimpan pas tutup popup)", "success");
            }
        } catch (err) {
            console.error(err);
            showToast("Gagal upload: " + err.message, "error");
        }
    }
};

// blur handler untuk semua data-edit-key
document.addEventListener("focusout", (e) => {
    if (e.target && e.target.matches && e.target.matches("[data-edit-key]")) {
        SiteEdit.handleBlur(e);
    }
});

// ============ HEADER MORE (titik tiga mobile) ============
const HeaderMore = {
    toggle() {
        const menu = document.getElementById("headerMoreMenu");
        const btn = document.getElementById("headerMoreBtn");
        if (!menu) return;
        menu.classList.toggle("open");
        if (menu.classList.contains("open")) HeaderMore._stagger(menu);
        if (btn) btn.classList.toggle("active", menu.classList.contains("open"));
    },
    // Delay cascade per item terlihat (gantiin nth-child CSS biar item
    // suntikan otomatis ikut + item hidden gak makan jatah).
    // Urut visual (computed order), bukan DOM — di mobile urutan DOM
    // beda sama tampilan gara-gara CSS order.
    _stagger(menu) {
        try {
            const vis = [];
            menu.querySelectorAll(".header-more-item").forEach((el) => {
                if (!el.offsetParent) return; // display:none = skip
                let ord = 0;
                try { ord = parseInt(getComputedStyle(el).order, 10) || 0; } catch (e) {}
                vis.push({ el, ord, idx: vis.length });
            });
            vis.sort((a, b) => (a.ord - b.ord) || (a.idx - b.idx));
            vis.forEach((v, i) => {
                v.el.style.transitionDelay = (0.03 + i * 0.04).toFixed(2) + "s";
            });
        } catch (e) {}
    },
    close() {
        const menu = document.getElementById("headerMoreMenu");
        const btn = document.getElementById("headerMoreBtn");
        if (menu) menu.classList.remove("open");
        if (btn) btn.classList.remove("active");
    },
    onEditToggle(checked) {
        const main = document.getElementById("editToggle");
        if (main) main.checked = checked;
        SiteEdit.toggle(checked);
        HeaderMore.close();
    },
    onThemeToggle(checked) {
        if (window.TarpanTheme && TarpanTheme.set) {
            TarpanTheme.set(checked ? "dark" : "light");
        } else {
            const val = checked ? "dark" : "light";
            try { localStorage.setItem("tarpan_theme", val); } catch {}
            if (checked) document.documentElement.setAttribute("data-theme", "dark");
            else document.documentElement.removeAttribute("data-theme");
        }
    },
    onSimToggle(checked) {
        HeaderMore.close();
        if (typeof OsisAuth !== "undefined" && OsisAuth.toggleSimulasi) {
            OsisAuth.toggleSimulasi(!!checked);
        }
    },
    async logout() {
        HeaderMore.close();
        // Samakan dengan tombol keluar di header (akun biasa = hapus akun).
        try {
            if (typeof OsisAuth !== "undefined" && OsisAuth.confirmLogout) {
                await OsisAuth.confirmLogout();
                return;
            }
        } catch (e) {}
        const yakin = await showPopup("Yakin mau logout?", "confirm");
        if (!yakin) return;
        OsisAuth.logout();
        OsisAuth.renderHeader();
    },
    refresh() {
        const wrap = document.getElementById("headerMoreWrap");
        const editRow = document.getElementById("headerMoreEditRow");
        const logoutBtn = document.getElementById("headerMoreLogout");
        const moreEdit = document.getElementById("headerMoreEditToggle");
        const rootOsisNav = document.getElementById("rootOsisNav");
        const moreOsisDash = document.getElementById("headerMoreOsisDash");
        const moreVisitor = document.getElementById("headerMoreVisitor");
        const u = OsisAuth.getUser && OsisAuth.getUser();
        const isOsis = !!(u && u.mode === "osis");
        const isLogged = !!(u && (u.mode === "osis" || u.mode === "biasa" || u.mode === "guest" || u.mode === "tamu"));
        const narrow = window.innerWidth <= 700;
        if (wrap) {
            // Tamu mobile tetap dapat titik-tiga kalau install app tersedia.
            // Desktop: titik-tiga selalu tampil (isi: Pengaturan, Notif, Install, Keluar).
            // Yang tampil di luar cuma: visitor, Dashboard OSIS, user-chip, Edit.
            var pwaSiap = false;
            try {
              pwaSiap = !!(window.PwaInstall && window.PwaInstall.tersedia && window.PwaInstall.tersedia());
            } catch (e) {}
            var itemInstall = document.getElementById("headerMoreInstall");
            if (itemInstall) itemInstall.style.display = pwaSiap ? "" : "none";
            // Titik-tiga selalu tampil di desktop & mobile (ada Mode Gelap & Pengaturan untuk semua pengguna).
            const showWrap = true;
            wrap.classList.toggle("show", showWrap);
            wrap.style.display = showWrap ? "" : "none";
        }
        if (rootOsisNav) {
            // desktop: tampil pill, mobile: sembunyi (masuk titik tiga)
            rootOsisNav.style.display = (isOsis && !narrow) ? "flex" : "none";
        }
        if (moreOsisDash) moreOsisDash.style.display = (isOsis && narrow) ? "" : "none";
        // Visitor di mobile masuk titik-tiga (tombol luar disembunyikan via CSS).
        if (moreVisitor) moreVisitor.style.display = narrow ? "" : "none";
        const superUser = (typeof OsisAuth.isSuper === "function") && OsisAuth.isSuper();
        const superAsli = (typeof OsisAuth.isSuperAsli === "function") ? OsisAuth.isSuperAsli() : superUser;
        const simRow = document.getElementById("headerMoreSimRow");
        const simTog = document.getElementById("headerMoreSimToggle");
        if (simRow) simRow.style.display = superAsli ? "" : "none";
        if (simTog) simTog.checked = !!(superAsli && OsisAuth.isSimulasi && OsisAuth.isSimulasi());
        // Edit mode di desktop pakai toggle pill di luar (editToggleWrap),
        // di titik-tiga cuma tampil saat mobile.
        if (editRow) editRow.style.display = (superUser && narrow) ? "" : "none";
        if (logoutBtn) logoutBtn.style.display = isLogged ? "" : "none";
        if (moreEdit) {
            const main = document.getElementById("editToggle");
            moreEdit.checked = !!(main && main.checked);
        }
        const moreTheme = document.getElementById("headerMoreThemeToggle");
        if (moreTheme) {
            moreTheme.checked = (window.TarpanTheme && TarpanTheme.isDark)
                ? TarpanTheme.isDark()
                : document.documentElement.getAttribute("data-theme") === "dark";
        }
    }
};
window.SiteEdit = SiteEdit;
window.HeaderMore = HeaderMore;

// tutup menu kalo klik di luar
document.addEventListener("click", (e) => {
    const wrap = document.getElementById("headerMoreWrap");
    const menu = document.getElementById("headerMoreMenu");
    if (!wrap || !menu || !menu.classList.contains("open")) return;
    if (wrap.contains(e.target)) return;
    HeaderMore.close();
});
window.addEventListener("resize", () => HeaderMore.refresh());

// refresh toggle visibility tiap login/logout
const _origRenderHeader = OsisAuth.renderHeader.bind(OsisAuth);
OsisAuth.renderHeader = function() {
    _origRenderHeader();
    const wrap = document.getElementById("editToggleWrap");
    const u = OsisAuth.getUser && OsisAuth.getUser();
    const superUser = (typeof OsisAuth.isSuper === "function") && OsisAuth.isSuper();
    if (wrap) wrap.style.display = superUser ? "" : "none";
    // sync checkbox titik tiga
    const moreEdit = document.getElementById("headerMoreEditToggle");
    const main = document.getElementById("editToggle");
    if (moreEdit && main) moreEdit.checked = main.checked;
    HeaderMore.refresh();
    if (!u || u.mode !== "osis") {
        document.body.classList.remove("edit-mode");
        try { if (window.Notice && Notice.hide) Notice.hide("editmode"); } catch {}
        const t = document.getElementById("editToggle");
        if (t) t.checked = false;
        if (moreEdit) moreEdit.checked = false;
        SiteEdit.removePhotoButtons();
        document.querySelectorAll("[data-edit-key]").forEach(el => el.contentEditable = "false");
    }
};

if (typeof onReady === "function") {
    onReady(() => SiteEdit.init());
} else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => SiteEdit.init());
} else {
    SiteEdit.init();
}
