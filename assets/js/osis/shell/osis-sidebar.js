// =========================================================================
// OSIS SIDEBAR - navigasi kiri internal (folder /osis/*). Disuntik otomatis.
// - "Quiet List, Loud Active" + Collapsible Grup + Mini Rail Desktop (72px)
// - Quick Search (/) + Pin Favorit Pribadi per pengurus (localStorage)
// - User Dock bawah (Profil, Beranda, Pengaturan, Mode Atur Menu)
// - Config pusat susunan menu di server (tabel site_content, kunci sidebar_menu)
// =========================================================================

// Auto-redirect semua halaman dashboard OSIS lama (/osis/*.html) ke halaman migrasi
// (kecuali migrasi.html sendiri atau ?stay=1 untuk akses darurat admin).
(function () {
  try {
    var p = (location.pathname || "").toLowerCase();
    if (!/\/osis\//.test(p)) return;
    if (/\/osis\/migrasi(\.html)?$/.test(p)) return;
    if (/(^|[?&])stay=1(&|$)/.test(location.search || "")) return;
    var slug = p.replace(/^.*\/osis\//, "").replace(/\.html$/i, "");
    var q = slug && slug !== "index" ? "?from=" + encodeURIComponent(slug) : "";
    location.replace("migrasi.html" + q);
  } catch (e) {}
})();

try {
  if (localStorage.getItem("osis_sidebar_collapsed") === "1") {
    document.documentElement.classList.add("osis-side-rail");
  }
} catch (e) {}

const OsisSidebar = {
  // Kunci config di site_content untuk area ini.
  KUNCI: "sidebar_menu",
  // Ingatan posisi scroll sidebar (sessionStorage, per tab).
  KUNCI_SCROLL: "osis_sidebar_scroll",
  // Ingatan mode lipat rail desktop & akordeon grup & pin favorit pribadi.
  KUNCI_RAIL: "osis_sidebar_collapsed",
  KUNCI_CLOSED_GRUP: "osis_side_closed_groups",
  KUNCI_PINS_PREFIX: "osis_side_pins_v1_",
  MAX_PINS: 6,

  // Seed bawaan Pin Favorit pribadi bila pengurus belum pernah mengatur sendiri.
  POPULER_DEFAULT: ["kalender", "agenda", "program-bulanan", "tabungan", "uang-kas"],

  // Peta migrasi halus dari grup lama "Umum" ke 3 grup baru yang lebih ringkas.
  LEGACY_UMUM_MAP: {
    kalender: "Utama",
    agenda: "Utama",
    informasi: "Utama",
    anggota: "Utama",
    "program-bulanan": "Proker & Media",
    "program-tahunan": "Proker & Media",
    poster: "Proker & Media",
    wawancara: "Rekrutmen & Tes",
    "hasil-wawancara": "Rekrutmen & Tes",
    tes: "Rekrutmen & Tes",
  },

  GRUP_META: {
    utama: { icon: "fa-solid fa-compass", warna: "#e11d2e", bg: "#ffe8ea", fg: "#9f1239", darkBg: "#34161e", darkFg: "#ff8c99" },
    umum: { icon: "fa-solid fa-compass", warna: "#e11d2e", bg: "#ffe8ea", fg: "#9f1239", darkBg: "#34161e", darkFg: "#ff8c99" },
    "proker & media": { icon: "fa-solid fa-rocket", warna: "#ea580c", bg: "#ffedd5", fg: "#c2410c", darkBg: "#331f12", darkFg: "#ffaf66" },
    "rekrutmen & tes": { icon: "fa-solid fa-clipboard-check", warna: "#7c3aed", bg: "#ede9fe", fg: "#6d28d9", darkBg: "#261a3b", darkFg: "#c4a5ff" },
    sekretaris: { icon: "fa-solid fa-folder-open", warna: "#2563eb", bg: "#dbeafe", fg: "#1d4ed8", darkBg: "#14243d", darkFg: "#8ab8ff" },
    bendahara: { icon: "fa-solid fa-coins", warna: "#1a7f37", bg: "#dcfce7", fg: "#166534", darkBg: "#122d1f", darkFg: "#7ce8a8" },
    "super admin": { icon: "fa-solid fa-crown", warna: "#ffd11a", bg: "#1a1314", fg: "#ffd11a", darkBg: "#2a2112", darkFg: "#ffd666" },
  },

  grupMeta(grup) {
    const k = String(grup || "").trim().toLowerCase();
    return (
      OsisSidebar.GRUP_META[k] || {
        icon: "fa-solid fa-layer-group",
        warna: "#f59e0b",
        bg: "#f5efea",
        fg: "#1a1314",
        darkBg: "#252227",
        darkFg: "#f4efe9",
      }
    );
  },

  DEFAULT_MENU: [
    { href: "index", label: "Dashboard", icon: "fa-solid fa-grip", grup: "", populer: false },
    { href: "kalender", label: "Kalender", icon: "fa-solid fa-calendar-check", grup: "Utama", populer: true },
    { href: "agenda", label: "Agenda", icon: "fa-solid fa-calendar-days", grup: "Utama", populer: true },
    { href: "informasi", label: "Informasi", icon: "fa-solid fa-bullhorn", grup: "Utama", populer: false },
    { href: "anggota", label: "Anggota", icon: "fa-solid fa-users", grup: "Utama", populer: false },
    { href: "program-bulanan", label: "Program Bulanan", icon: "fa-solid fa-calendar-week", grup: "Proker & Media", populer: true },
    { href: "program-tahunan", label: "Program Tahunan", icon: "fa-solid fa-calendar", grup: "Proker & Media", populer: false },
    { href: "poster", label: "Poster", icon: "fa-solid fa-newspaper", grup: "Proker & Media", populer: false },
    { href: "wawancara", label: "Wawancara", icon: "fa-solid fa-comments", grup: "Rekrutmen & Tes", populer: false },
    { href: "hasil-wawancara", label: "Hasil Wawancara", icon: "fa-solid fa-square-poll-vertical", grup: "Rekrutmen & Tes", populer: false },
    { href: "tes", label: "Tes & Kuis", icon: "fa-solid fa-clipboard-question", grup: "Rekrutmen & Tes", populer: false },
    { href: "absensi", label: "Absensi", icon: "fa-solid fa-clipboard-user", grup: "Sekretaris", populer: false },
    { href: "absensi-kegiatan", label: "Absen Kegiatan", icon: "fa-solid fa-calendar-check", grup: "Sekretaris", populer: false },
    { href: "absensi-panitia", label: "Absen Panitia", icon: "fa-solid fa-user-check", grup: "Sekretaris", populer: false },
    { href: "notulensi", label: "Notulensi", icon: "fa-solid fa-clipboard-list", grup: "Sekretaris", populer: false },
    { href: "dokumen", label: "Dokumen", icon: "fa-solid fa-folder-open", grup: "Sekretaris", populer: false },
    { href: "keuangan", label: "Keuangan", icon: "fa-solid fa-wallet", grup: "Bendahara", populer: false },
    { href: "tabungan", label: "Tabungan", icon: "fa-solid fa-piggy-bank", grup: "Bendahara", populer: true },
    { href: "uang-kas", label: "Uang Kas", icon: "fa-solid fa-coins", grup: "Bendahara", populer: true },
    { href: "akses", label: "Akses", icon: "fa-solid fa-key", super: true, grup: "Super Admin", populer: false },
    { href: "users", label: "Akun OSIS", icon: "fa-solid fa-user-gear", super: true, grup: "Super Admin", populer: false },
    { href: "logs", label: "Logs", icon: "fa-solid fa-clock-rotate-left", super: true, grup: "Super Admin", populer: false },
    { href: "notifikasi", label: "Kirim Notifikasi", icon: "fa-solid fa-paper-plane", super: true, grup: "Super Admin", populer: false },
  ],

  // Kompatibel ke belakang: kode lama baca OsisSidebar.MENU (array).
  MENU: [
    ["index", "Dashboard", "fa-solid fa-grip"],
    ["anggota", "Anggota", "fa-solid fa-users"],
    ["absensi", "Absensi", "fa-solid fa-clipboard-user"],
    ["absensi-kegiatan", "Absen Kegiatan", "fa-solid fa-calendar-check"],
    ["absensi-panitia", "Absen Panitia", "fa-solid fa-user-check"],
    ["tabungan", "Tabungan", "fa-solid fa-piggy-bank"],
    ["uang-kas", "Uang Kas", "fa-solid fa-coins"],
    ["keuangan", "Keuangan", "fa-solid fa-wallet"],
    ["kalender", "Kalender", "fa-solid fa-calendar-check"],
    ["agenda", "Agenda", "fa-solid fa-calendar-days"],
    ["dokumen", "Dokumen", "fa-solid fa-folder-open"],
    ["poster", "Poster", "fa-solid fa-newspaper"],
    ["informasi", "Informasi", "fa-solid fa-bullhorn"],
    ["notulensi", "Notulensi", "fa-solid fa-clipboard-list"],
    ["wawancara", "Wawancara", "fa-solid fa-comments"],
    ["hasil-wawancara", "Hasil Wawancara", "fa-solid fa-square-poll-vertical"],
    ["tes", "Tes & Kuis", "fa-solid fa-clipboard-question"],
    ["program-tahunan", "Program Tahunan", "fa-solid fa-calendar"],
    ["program-bulanan", "Program Bulanan", "fa-solid fa-calendar-week"],
    ["profil", "Profil Saya", "fa-solid fa-circle-user"],
    ["akses", "Akses", "fa-solid fa-key", "super"],
    ["users", "Akun OSIS", "fa-solid fa-user-gear", "super"],
    ["logs", "Logs", "fa-solid fa-clock-rotate-left", "super"],
    ["notifikasi", "Notifikasi", "fa-solid fa-paper-plane", "super"],
  ],

  // Daftar kelas ikon Font Awesome yang sering dipakai (referensi),
  // bisa dipakai buat isi kolom "Ikon" di form tambah/edit.
  ICONS: [
    "fa-solid fa-grip",
    "fa-solid fa-compass",
    "fa-solid fa-rocket",
    "fa-solid fa-users",
    "fa-solid fa-bullhorn",
    "fa-solid fa-calendar-check",
    "fa-solid fa-calendar-days",
    "fa-solid fa-calendar-week",
    "fa-solid fa-calendar",
    "fa-solid fa-clipboard-user",
    "fa-solid fa-user-check",
    "fa-solid fa-clipboard-list",
    "fa-solid fa-clipboard-check",
    "fa-solid fa-clipboard-question",
    "fa-solid fa-comments",
    "fa-solid fa-square-poll-vertical",
    "fa-solid fa-piggy-bank",
    "fa-solid fa-coins",
    "fa-solid fa-wallet",
    "fa-solid fa-folder-open",
    "fa-solid fa-newspaper",
    "fa-solid fa-file-lines",
    "fa-solid fa-list-check",
    "fa-solid fa-key",
    "fa-solid fa-user-gear",
    "fa-solid fa-clock-rotate-left",
    "fa-solid fa-paper-plane",
    "fa-solid fa-bell",
    "fa-solid fa-link",
  ],

  // Config dari server (null = belum dimuat / tidak ada -> pakai bawaan).
  serverMenu: null,
  _scrollAwal: null, // posisi scroll sidebar yang mau dipulihkan (sekali pas load)
  searchQuery: "",
  _grupAktifDibuka: false,
  editMode: false,
  editIndex: -1, // -1 = tambah baru, >=0 = lagi edit item ke-N
  draft: null, // draf mode atur (disimpan ke server pas pencet "Selesai")
  _undo: [], // tumpukan undo draf (snapshot tiap aksi di mode atur)
  drag: null, // status drag & drop urutan (mode atur)
  _dragToken: 0,
  _baruDrag: 0,
  _timerTahan: null, // timer "tahan di kartu" buat drag sentuh
  _blokGulir: null, // listener touchmove penahan scroll saat drag

  cacheKey() {
    return "sidebar_" + OsisSidebar.KUNCI;
  },

  _userLokal() {
    try {
      if (typeof OsisAuth !== "undefined" && OsisAuth.getUser) return OsisAuth.getUser();
      return JSON.parse(localStorage.getItem("osis_user") || "null");
    } catch (e) {
      return null;
    }
  },

  _aksesLokal() {
    try {
      if (typeof OsisAuth !== "undefined" && OsisAuth.getAkses) return OsisAuth.getAkses();
      const a = JSON.parse(localStorage.getItem("osis_akses") || "null");
      if (a && a.super) {
        const sim = JSON.parse(sessionStorage.getItem("osis_simulasi") || "null");
        if (sim && sim.aktif) {
          return {
            ...a,
            super: false,
            lintas_angkatan: false,
            halaman: sim.mode === "custom" && Array.isArray(sim.halaman) ? sim.halaman : [],
            angkatan_id: sim.angkatan_id || a.angkatan_id || null,
            angkatan: sim.angkatan || a.angkatan || "",
          };
        }
      }
      return a;
    } catch (e) {
      return null;
    }
  },

  uid() {
    try {
      const u = OsisSidebar._userLokal();
      if (u && u.mode === "osis" && u.id) return u.id;
    } catch (e) {}
    return null;
  },

  // Boleh mengatur sidebar? super_admin selalu lolos (punya semua hak).
  bisaAtur() {
    try {
      if (typeof OsisAuth !== "undefined" && OsisAuth.bisa) {
        return !!OsisAuth.bisa("site");
      }
      const u = OsisSidebar._userLokal();
      const a = OsisSidebar._aksesLokal();
      if (!u || u.mode !== "osis" || !a) return false;
      if (a.super) return true;
      const list = Array.isArray(a.halaman) ? a.halaman : [];
      return list.includes("site") || list.includes("*");
    } catch (e) {
      return false;
    }
  },

  // Normalisasi 1 entri: dukung format lama [href,label,icon,flag]
  // maupun format baru {href,label,icon,super,grup,populer}.
  normalizeItem(raw) {
    if (Array.isArray(raw)) {
      return {
        href: String(raw[0] || "").trim(),
        label: String(raw[1] || "").trim(),
        icon: String(raw[2] || "fa-solid fa-link").trim() || "fa-solid fa-link",
        super: raw[3] === "super" || raw[3] === true,
        grup: "",
        populer: false,
      };
    }
    const o = raw && typeof raw === "object" ? raw : {};
    return {
      href: String(o.href || "").trim(),
      label: String(o.label || "").trim(),
      icon: String(o.icon || "fa-solid fa-link").trim() || "fa-solid fa-link",
      super: o.super === true || o.super === "super",
      grup: String(o.grup || "").trim(),
      populer: o.populer === true || o.populer === "true" || o.populer === 1,
    };
  },

  // Normalisasi array menu; fallback isi populer bawaan & auto-upgrade grup "Umum" lama.
  normalisasiDaftar(rawArr) {
    if (!Array.isArray(rawArr)) return [];
    const punyaPopuler = rawArr.some(
      (x) =>
        x &&
        typeof x === "object" &&
        !Array.isArray(x) &&
        Object.prototype.hasOwnProperty.call(x, "populer"),
    );
    let items = rawArr
      .map((x) => OsisSidebar.normalizeItem(x))
      .filter((x) => x.href && x.label);
    if (!punyaPopuler) {
      items.forEach((it) => {
        if (OsisSidebar.POPULER_DEFAULT.includes(OsisSidebar.slugHref(it.href))) {
          it.populer = true;
        }
      });
    }
    if (items.length && !items.some((it) => OsisSidebar.slugHref(it.href) === "kalender")) {
      const idxAg = items.findIndex((it) => OsisSidebar.slugHref(it.href) === "agenda");
      const entriKal = {
        href: "kalender",
        label: "Kalender",
        icon: "fa-solid fa-calendar-check",
        super: false,
        grup: idxAg >= 0 ? items[idxAg].grup || "Utama" : "Utama",
        populer: true,
      };
      if (idxAg >= 0) items.splice(idxAg, 0, entriKal);
      else items.push(entriKal);
    }
    if (items.length && !items.some((it) => OsisSidebar.slugHref(it.href) === "absensi-panitia")) {
      const idxAbs = items.findIndex((it) => OsisSidebar.slugHref(it.href) === "absensi");
      const entriAp = {
        href: "absensi-panitia",
        label: "Absen Panitia",
        icon: "fa-solid fa-user-check",
        super: false,
        grup: idxAbs >= 0 ? items[idxAbs].grup || "Sekretaris" : "Sekretaris",
        populer: false,
      };
      if (idxAbs >= 0) items.splice(idxAbs + 1, 0, entriAp);
      else items.push(entriAp);
    }
    if (items.length && !items.some((it) => OsisSidebar.slugHref(it.href) === "absensi-kegiatan")) {
      const idxAp = items.findIndex((it) => OsisSidebar.slugHref(it.href) === "absensi-panitia");
      const idxAbs = idxAp >= 0 ? idxAp : items.findIndex((it) => OsisSidebar.slugHref(it.href) === "absensi");
      const entriAk = {
        href: "absensi-kegiatan",
        label: "Absen Kegiatan",
        icon: "fa-solid fa-calendar-check",
        super: false,
        grup: idxAbs >= 0 ? items[idxAbs].grup || "Sekretaris" : "Sekretaris",
        populer: false,
      };
      if (idxAbs >= 0) items.splice(idxAbs + 1, 0, entriAk);
      else items.push(entriAk);
    }

    // Migrasi halus bila cache/DB masih menyimpan grup tunggal "Umum" lama.
    const adaUmumLama = items.some((it) => String(it.grup || "").trim().toLowerCase() === "umum");
    const sudahGrupBaru = items.some((it) =>
      ["utama", "proker & media", "rekrutmen & tes"].includes(String(it.grup || "").trim().toLowerCase()),
    );
    if (adaUmumLama && !sudahGrupBaru) {
      items = items.filter((it) => {
        const sl = OsisSidebar.slugHref(it.href);
        return sl !== "profil" && sl !== "pengaturan";
      });
      items.forEach((it) => {
        if (String(it.grup || "").trim().toLowerCase() === "umum") {
          const sl = OsisSidebar.slugHref(it.href);
          it.grup = OsisSidebar.LEGACY_UMUM_MAP[sl] || "Utama";
        }
      });
      const prioGrup = ["", "utama", "proker & media", "rekrutmen & tes", "sekretaris", "bendahara"];
      const urutanGrup = [];
      prioGrup.forEach((g) => {
        const hit = items.find((m) => String(m.grup || "").trim().toLowerCase() === g);
        if (hit) urutanGrup.push(String(hit.grup || "").trim());
      });
      items.forEach((m) => {
        const g = String(m.grup || "").trim();
        if (g.toLowerCase() !== "super admin" && !urutanGrup.includes(g)) urutanGrup.push(g);
      });
      const hitSuper = items.find((m) => String(m.grup || "").trim().toLowerCase() === "super admin");
      if (hitSuper && !urutanGrup.includes(String(hitSuper.grup || "").trim())) {
        urutanGrup.push(String(hitSuper.grup || "").trim());
      }
      const rapi = [];
      urutanGrup.forEach((g) => {
        items.forEach((m) => {
          if (String(m.grup || "").trim() === g) rapi.push(m);
        });
      });
      items = rapi;
    }
    return items;
  },

  // Menu efektif: config server kalau ada, kalau tidak = bawaan.
  // Di mode atur, yang dipakai = draf lokal (belum kekirim sampai "Selesai").
  getMenu() {
    if (OsisSidebar.editMode && Array.isArray(OsisSidebar.draft))
      return OsisSidebar.draft.map((x) => ({ ...x }));
    return OsisSidebar.menuTersimpan();
  },

  // Susunan yang lagi berlaku di luar draf (server / bawaan).
  menuTersimpan() {
    if (Array.isArray(OsisSidebar.serverMenu) && OsisSidebar.serverMenu.length)
      return OsisSidebar.serverMenu.map((x) => ({ ...x }));
    return OsisSidebar.DEFAULT_MENU.map((x) => ({ ...x }));
  },

  // Ubah menu secara lokal (belum kekirim - nunggu tombol "Selesai").
  terapkanDraft(items) {
    if (OsisSidebar.editMode && Array.isArray(OsisSidebar.draft)) {
      // Simpen kondisi sebelumnya buat tombol Undo.
      OsisSidebar._undo.push(OsisSidebar.draft);
      if (OsisSidebar._undo.length > 50) OsisSidebar._undo.shift();
    }
    OsisSidebar.draft = (items || []).map((x) => OsisSidebar.normalizeItem(x));
    OsisSidebar.renderMenu();
  },

  // Balikin draf ke kondisi sebelum aksi terakhir (bisa diulang-ulang).
  undo() {
    if (!OsisSidebar.editMode) return;
    const arr = OsisSidebar._undo;
    if (!Array.isArray(arr) || !arr.length) {
      if (typeof showToast === "function")
        showToast("Belum ada yang bisa dibatalin.", "info");
      return;
    }
    OsisSidebar.draft = arr.pop().map((x) => OsisSidebar.normalizeItem(x));
    OsisSidebar.renderMenu();
  },

  // Bandingin 2 susunan menu (deteksi ada perubahan atau nggak).
  menuSama(a, b) {
    const x = Array.isArray(a) ? a : [];
    const y = Array.isArray(b) ? b : [];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) {
      const p = OsisSidebar.normalizeItem(x[i]);
      const q = OsisSidebar.normalizeItem(y[i]);
      if (
        p.href !== q.href ||
        p.label !== q.label ||
        p.icon !== q.icon ||
        p.super !== q.super ||
        p.grup !== q.grup ||
        !!p.populer !== !!q.populer
      )
        return false;
    }
    return true;
  },

  // Tombol Undo di footer (cuma muncul pas mode atur, mati kalau riwayat kosong).
  perbaruiUndo() {
    const btn = document.getElementById("osisSideUndo");
    if (!btn) return;
    btn.disabled = !OsisSidebar._undo || !OsisSidebar._undo.length;
  },

  // Tandai tombol "Simpan" kalau draf belum disimpan (titik kuning).
  tandaiKotor() {
    const btn = document.getElementById("osisSideSimpan") || document.getElementById("osisSideAtur");
    if (!btn) return;
    const kotor =
      OsisSidebar.editMode &&
      Array.isArray(OsisSidebar.draft) &&
      !OsisSidebar.menuSama(OsisSidebar.draft, OsisSidebar.menuTersimpan());
    btn.classList.toggle("kotor", !!kotor);
  },

  bacaCache() {
    // Cache lokal biar sidebar langsung tampil + tetap ada saat offline
    // (tetap kebaca sinkron walau db.js / Cache belum dieksekusi).
    try {
      let arr = null;
      if (typeof Cache !== "undefined" && Cache.get) {
        arr = Cache.get(OsisSidebar.cacheKey());
      } else {
        const rawV3 = localStorage.getItem("osis_cache_v3_" + OsisSidebar.cacheKey());
        if (rawV3) {
          const obj = JSON.parse(rawV3);
          arr = obj && Array.isArray(obj.data) ? obj.data : obj;
        }
        if (!Array.isArray(arr)) {
          const raw = localStorage.getItem("osis_cache_" + OsisSidebar.cacheKey());
          arr = raw ? JSON.parse(raw) : null;
        }
      }
      if (Array.isArray(arr) && arr.length) {
        const items = OsisSidebar.normalisasiDaftar(arr);
        if (items.length) return items;
      }
    } catch (e) {}
    return null;
  },

  tulisCache(items) {
    try {
      if (typeof Cache !== "undefined" && Cache.set) {
        Cache.set(OsisSidebar.cacheKey(), items);
      } else {
        localStorage.setItem(
          "osis_cache_" + OsisSidebar.cacheKey(),
          JSON.stringify(items),
        );
      }
    } catch (e) {}
  },

  // Muat config pusat: cache dulu (instan), lalu server (segarkan bila berubah).
  async muat() {
    const sebelum = OsisSidebar.menuTersimpan();
    const cache = OsisSidebar.bacaCache();
    if (cache && !OsisSidebar._kotor) {
      OsisSidebar.serverMenu = cache;
      if (!OsisSidebar.menuSama(OsisSidebar.menuTersimpan(), sebelum)) {
        OsisSidebar.renderMenu();
      }
    }
    if (typeof getSidebarMenu !== "function") return;
    const sebelumServer = OsisSidebar.menuTersimpan();
    try {
      const arr = await getSidebarMenu(OsisSidebar.KUNCI);
      if (Array.isArray(arr) && arr.length) {
        const items = OsisSidebar.normalisasiDaftar(arr);
        // Jangan nimpa perubahan lokal yang belum kelar ke-upload.
        if (items.length && !OsisSidebar._kotor) {
          OsisSidebar.serverMenu = items;
          OsisSidebar.tulisCache(items);
        }
      }
    } catch (e) {
      // offline / gagal: tetap pakai cache atau bawaan
    }
    if (!OsisSidebar.menuSama(OsisSidebar.menuTersimpan(), sebelumServer)) {
      OsisSidebar.renderMenu();
    }
  },

  // Simpan susunan ke server (berlaku untuk semua user).
  // Tampilan + cache langsung berubah (optimis); uploadnya jalan di belakang.
  simpanKeServer(items, pesanOk) {
    const uid = OsisSidebar.uid();
    if (!uid) {
      if (typeof showToast === "function")
        showToast("Login dulu sebagai OSIS.", "error");
      return false;
    }
    const bersih = (items || [])
      .map((x) => OsisSidebar.normalizeItem(x))
      .filter((x) => x.href && x.label)
      .map((x) => ({
        href: x.href,
        label: x.label,
        icon: x.icon,
        super: !!x.super,
        grup: String(x.grup || "").trim(),
        populer: !!x.populer,
      }));
    if (!bersih.length) {
      if (typeof showToast === "function")
        showToast("Menu tidak boleh kosong semua.", "error");
      return false;
    }
    // Tampilan + cache dulu - gak nunggu server.
    OsisSidebar.serverMenu = bersih;
    OsisSidebar.tulisCache(bersih);
    OsisSidebar.renderMenu();
    OsisSidebar._kotor = true; // ada perubahan lokal yang belum kekirim
    // Upload di belakang: di-debounce (drag cepat jadi 1 kiriman) + diantre biar urut.
    OsisSidebar._pesanSimpan = pesanOk || "Sidebar diperbarui untuk semua user.";
    clearTimeout(OsisSidebar._timerSimpan);
    OsisSidebar._timerSimpan = setTimeout(() => OsisSidebar.kirimKeServer(), 300);
    return true;
  },

  // Kirim snapshot paling baru ke server di belakang layar.
  kirimKeServer() {
    const uid = OsisSidebar.uid();
    const bersih = OsisSidebar.serverMenu;
    if (!uid || !bersih) return;
    const pesan = OsisSidebar._pesanSimpan;
    OsisSidebar._pesanSimpan = "";
    OsisSidebar._antre = (OsisSidebar._antre || Promise.resolve()).then(
      async () => {
        try {
          if (typeof simpanSidebarMenu !== "function")
            throw new Error("db.js belum dimuat.");
          await simpanSidebarMenu(uid, OsisSidebar.KUNCI, bersih);
          if (pesan && typeof showToast === "function") showToast(pesan, "success");
        } catch (err) {
          if (typeof showToast === "function")
            showToast(
              "Gagal simpan: " + (err && err.message ? err.message : err),
              "error",
            );
        }
        // Kalau gak ada perubahan yang lebih baru, berarti udah sinkron.
        if (OsisSidebar.serverMenu === bersih) OsisSidebar._kotor = false;
      },
    );
  },

  async resetMenu() {
    let yakin = true;
    try {
      yakin = (typeof showPopup === "function")
        ? !!(await showPopup("Kembalikan menu sidebar ke susunan bawaan?", "confirm"))
        : true;
    } catch (e) { yakin = true; }
    if (!yakin) return;
    OsisSidebar.editIndex = -1;
    OsisSidebar.terapkanDraft(OsisSidebar.DEFAULT_MENU.map((x) => ({ ...x })));
    if (typeof showToast === "function")
      showToast("Bawaan diterapkan — tekan Selesai buat nyimpen.", "info");
  },

  // Entri super (mis. Akses) cuma tampil untuk super_admin.
  // Profil & Pengaturan dikeluarkan dari list tengah karena sudah ada di User Dock bawah.
  menuTampil() {
    let superUser = false;
    try {
      if (typeof OsisAuth !== "undefined" && OsisAuth.isSuper) {
        superUser = !!OsisAuth.isSuper();
      } else {
        const u = OsisSidebar._userLokal();
        const a = OsisSidebar._aksesLokal();
        superUser = !!(u && u.mode === "osis" && a && a.super);
      }
    } catch (e) {}
    return OsisSidebar.getMenu().filter((m) => {
      if (m.super && !superUser) return false;
      const sl = OsisSidebar.slugHref(m.href);
      if (sl === "profil" || sl === "pengaturan") return false;
      return true;
    });
  },

  // ---- Mode Mini Rail Desktop (280px <-> 72px) ----
  isCollapsed() {
    try {
      return localStorage.getItem(OsisSidebar.KUNCI_RAIL) === "1";
    } catch (e) {
      return false;
    }
  },

  isRailDesktop() {
    return (
      typeof window !== "undefined" &&
      window.innerWidth >= 900 &&
      !OsisSidebar.editMode &&
      OsisSidebar.isCollapsed()
    );
  },

  setCollapsed(val) {
    const on = !!val;
    try {
      localStorage.setItem(OsisSidebar.KUNCI_RAIL, on ? "1" : "0");
    } catch (e) {}
    OsisSidebar.sembunyiTip();
    OsisSidebar.terapkanMode();
    OsisSidebar.perbaruiTombolCollapse();
  },

  toggleCollapse() {
    if (OsisSidebar.editMode) return;
    OsisSidebar.setCollapsed(!OsisSidebar.isCollapsed());
  },

  perbaruiTombolCollapse() {
    const btn = document.getElementById("osisSideCollapse");
    if (!btn) return;
    const rail = OsisSidebar.isCollapsed();
    const lbl = rail ? "Lebarkan Sidebar [" : "Kecilkan Sidebar [";
    btn.title = lbl;
    btn.setAttribute("aria-label", lbl);
    btn.setAttribute("data-tip", rail ? "Lebarkan Sidebar" : "");
    const ico = btn.querySelector("i");
    if (ico) {
      ico.className = rail ? "fa-solid fa-angles-right" : "fa-solid fa-angles-left";
    }
  },

  // ---- Collapsible Grup (Accordion) ----
  getClosedGroups() {
    try {
      const raw = JSON.parse(localStorage.getItem(OsisSidebar.KUNCI_CLOSED_GRUP) || "[]");
      if (Array.isArray(raw)) {
        return new Set(raw.map((x) => String(x || "").trim().toLowerCase()).filter(Boolean));
      }
    } catch (e) {}
    return new Set();
  },

  simpanClosedGroups(setObj) {
    try {
      localStorage.setItem(OsisSidebar.KUNCI_CLOSED_GRUP, JSON.stringify([...setObj]));
    } catch (e) {}
  },

  pastikanGrupAktifBuka(items) {
    if (OsisSidebar._grupAktifDibuka) return;
    OsisSidebar._grupAktifDibuka = true;
    const cur = OsisSidebar.halamanAktif();
    const hit = (items || []).find((m) => OsisSidebar.slugHref(m.href) === cur);
    const g = hit ? String(hit.grup || "").trim().toLowerCase() : "";
    if (!g) return;
    const closed = OsisSidebar.getClosedGroups();
    if (closed.has(g)) {
      closed.delete(g);
      OsisSidebar.simpanClosedGroups(closed);
    }
  },

  toggleGrup(namaGrup) {
    if (OsisSidebar.searchQuery.trim()) return;
    const k = String(namaGrup || "").trim().toLowerCase();
    if (!k) return;
    const closed = OsisSidebar.getClosedGroups();
    const jadiTutup = !closed.has(k);
    if (jadiTutup) closed.add(k);
    else closed.delete(k);
    OsisSidebar.simpanClosedGroups(closed);
    const nav = document.getElementById("osisSideNav");
    if (!nav) return;
    nav.querySelectorAll(".osis-side-group").forEach((sec) => {
      if (String(sec.dataset.grup || "").trim().toLowerCase() === k) {
        sec.classList.toggle("is-closed", jadiTutup);
        const btn = sec.querySelector(".osis-side-sec");
        if (btn) btn.setAttribute("aria-expanded", jadiTutup ? "false" : "true");
      }
    });
  },

  // ---- Pin Favorit Pribadi per Pengurus (localStorage) ----
  pinKey() {
    const id = OsisSidebar.uid();
    return OsisSidebar.KUNCI_PINS_PREFIX + (id ? String(id) : "anon");
  },

  getPinSlugs(availItems) {
    const items = Array.isArray(availItems) ? availItems : OsisSidebar.menuTampil();
    const validSet = new Set(items.map((m) => OsisSidebar.slugHref(m.href)).filter(Boolean));
    try {
      const raw = localStorage.getItem(OsisSidebar.pinKey());
      if (raw !== null) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          const out = [];
          arr.forEach((s) => {
            const k = String(s || "").trim().toLowerCase();
            if (k && k !== "index" && validSet.has(k) && !out.includes(k)) out.push(k);
          });
          return out.slice(0, OsisSidebar.MAX_PINS);
        }
      }
    } catch (e) {}
    const seed = [];
    items.forEach((m) => {
      const sl = OsisSidebar.slugHref(m.href);
      if (m.populer && sl && sl !== "index" && !seed.includes(sl)) seed.push(sl);
    });
    return seed.slice(0, 5);
  },

  togglePin(slug) {
    const sl = String(slug || "").trim().toLowerCase();
    if (!sl || sl === "index") return;
    const avail = OsisSidebar.menuTampil();
    const cur = OsisSidebar.getPinSlugs(avail);
    const idx = cur.indexOf(sl);
    let dipasang = false;
    if (idx >= 0) {
      cur.splice(idx, 1);
    } else {
      if (cur.length >= OsisSidebar.MAX_PINS) {
        if (typeof showToast === "function") {
          showToast("Favorit penuh (maks " + OsisSidebar.MAX_PINS + " menu). Lepas satu dulu.", "info");
        }
        return;
      }
      cur.push(sl);
      dipasang = true;
    }
    try {
      localStorage.setItem(OsisSidebar.pinKey(), JSON.stringify(cur));
    } catch (e) {}
    OsisSidebar.sembunyiTip();
    OsisSidebar.renderPins(avail);
    const nav = document.getElementById("osisSideNav");
    if (nav) {
      nav.querySelectorAll(".side-pin-btn").forEach((b) => {
        if (String(b.dataset.pin || "").toLowerCase() === sl) {
          b.classList.toggle("pinned", dipasang);
          const ttl = dipasang ? "Lepas dari Favorit" : "Sematkan ke Favorit";
          b.title = ttl;
          b.setAttribute("aria-label", ttl);
        }
      });
    }
    if (typeof showToast === "function") {
      showToast(dipasang ? "Disematkan ke Favorit." : "Dilepas dari Favorit.", dipasang ? "success" : "info");
    }
  },

  renderPins(availItems) {
    try {
      window.dispatchEvent(new CustomEvent("osis:sidebar-menu", { detail: availItems || null }));
    } catch (e) {}
    const wrap = document.getElementById("osisSidePinWrap");
    if (!wrap) return;
    if (OsisSidebar.editMode || OsisSidebar.searchQuery.trim()) {
      wrap.hidden = true;
      wrap.innerHTML = "";
      return;
    }
    const items = Array.isArray(availItems) ? availItems : OsisSidebar.menuTampil();
    const slugs = OsisSidebar.getPinSlugs(items);
    const bySlug = new Map();
    items.forEach((m) => {
      const s = OsisSidebar.slugHref(m.href);
      if (s && !bySlug.has(s)) bySlug.set(s, m);
    });
    const pinned = slugs.map((s) => bySlug.get(s)).filter(Boolean);
    if (!pinned.length) {
      wrap.hidden = true;
      wrap.innerHTML = "";
      return;
    }
    const cur = OsisSidebar.halamanAktif();
    wrap.hidden = false;
    wrap.innerHTML =
      '<div class="osis-pin-strip">' +
      '<span class="pin-lbl" title="Favorit Saya (klik ikon pin di daftar menu untuk mengatur)"><i class="fa-solid fa-star"></i></span>' +
      '<div class="pin-list">' +
      pinned
        .map((m) => {
          const sl = OsisSidebar.slugHref(m.href);
          const aktif = sl && sl === cur ? " active" : "";
          return (
            '<a href="' +
            OsisSidebar.esc(m.href) +
            '" class="osis-pin-chip' +
            aktif +
            '" data-tip="' +
            OsisSidebar.esc(m.label) +
            '" data-tip-pos="bottom" aria-label="' +
            OsisSidebar.esc(m.label) +
            '"><i class="' +
            OsisSidebar.esc(m.icon) +
            '"></i></a>'
          );
        })
        .join("") +
      "</div></div>";
  },

  // ---- User Dock Bawah ----
  inisialNama(teks) {
    const bersih = String(teks || "").trim();
    if (!bersih) return "O";
    const kata = bersih.split(/\s+/).filter(Boolean);
    if (kata.length >= 2) return (kata[0][0] + kata[1][0]).toUpperCase();
    return bersih.slice(0, 2).toUpperCase();
  },

  resolveFotoUrl(path) {
    const p = String(path || "").trim();
    if (!p) return "";
    if (typeof getFoto === "function") return getFoto(p, true);
    if (p.startsWith("http") || p.startsWith("data:")) return p;
    const base =
      typeof R2_PUBLIC_BASE === "string" && R2_PUBLIC_BASE.startsWith("http")
        ? R2_PUBLIC_BASE.replace(/\/$/, "")
        : "https://media.osistarpanone.my.id";
    return base + "/" + p.replace(/^\/+/, "");
  },

  perbaruiUserDock() {
    const card = document.getElementById("osisSideUserCard");
    const ava = document.getElementById("osisSideUserAva");
    const nm = document.getElementById("osisSideUserName");
    const rl = document.getElementById("osisSideUserRole");
    if (!card || !ava || !nm || !rl) return;
    const u = OsisSidebar._userLokal();
    const a = OsisSidebar._aksesLokal();
    const nama = u ? String(u.nama || u.username || "Pengurus OSIS").trim() : "Pengurus OSIS";
    let jabatan = "Panel Pengurus";
    if (u && u.mode === "osis") {
      if (a && a.super) jabatan = "Super Admin";
      else jabatan = String(u.jabatan || (a && a.sekbid_nama) || "Pengurus OSIS").trim();
    }
    nm.textContent = nama;
    rl.textContent = jabatan;
    card.classList.toggle("active", OsisSidebar.halamanAktif() === "profil");
    card.setAttribute("data-tip", nama + " · Profil Saya");

    const fotoUrl = u && u.foto ? OsisSidebar.resolveFotoUrl(u.foto) : "";
    const inisial = OsisSidebar.inisialNama(nama);
    if (ava.dataset.fotoSig !== fotoUrl + "|" + inisial) {
      ava.dataset.fotoSig = fotoUrl + "|" + inisial;
      if (fotoUrl) {
        ava.innerHTML = "";
        const img = document.createElement("img");
        img.src = fotoUrl;
        img.alt = "";
        img.decoding = "async";
        img.onerror = () => {
          ava.textContent = inisial;
        };
        ava.appendChild(img);
      } else {
        ava.textContent = inisial;
      }
    }
  },

  // ---- Floating Tooltip (Mode Rail & Chip Pin Favorit) ----
  pastikanTipEl() {
    let tip = document.getElementById("osisSideTip");
    if (!tip && document.body) {
      tip = document.createElement("div");
      tip.id = "osisSideTip";
      tip.className = "osis-side-tip";
      tip.setAttribute("role", "tooltip");
      tip.hidden = true;
      document.body.appendChild(tip);
    }
    return tip;
  },

  tampilTip(el, teks, pos) {
    if (!el || !teks) return OsisSidebar.sembunyiTip();
    const tip = OsisSidebar.pastikanTipEl();
    if (!tip) return;
    tip.textContent = teks;
    tip.hidden = false;
    tip.classList.toggle("pos-bottom", pos === "bottom");
    const r = el.getBoundingClientRect();
    if (pos === "bottom") {
      const w = tip.offsetWidth || 80;
      const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
      tip.style.left = Math.round(left) + "px";
      tip.style.top = Math.round(r.bottom + 7) + "px";
    } else {
      const h = tip.offsetHeight || 28;
      const sb = document.getElementById("osisSidebar");
      const sbRight = sb ? sb.getBoundingClientRect().right : r.right;
      const top = Math.max(8, Math.min(window.innerHeight - h - 8, r.top + r.height / 2 - h / 2));
      tip.style.left = Math.round(sbRight + 10) + "px";
      tip.style.top = Math.round(top) + "px";
    }
  },

  sembunyiTip() {
    const tip = document.getElementById("osisSideTip");
    if (tip) tip.hidden = true;
  },

  esc(s) {
    if (typeof escapeHtml === "function") return escapeHtml(s);
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[c]);
  },

  // Cocokkan href dengan halaman aktif (dukung "agenda", "agenda.html",
  // "../index#/", URL penuh, dsb).
  slugHref(href) {
    const h = String(href || "").trim();
    if (!h || h.startsWith("#") || h.startsWith("http") || h.includes("://"))
      return "";
    const last = h.split("?")[0].split("#")[0].split("/").pop() || "";
    return last.toLowerCase().replace(/\.html?$/, "");
  },

  toggle() {
    const sb = document.getElementById("osisSidebar");
    if (!sb) return;
    sb.classList.contains("open") ? OsisSidebar.close() : OsisSidebar.open();
  },

  open() {
    const sb = document.getElementById("osisSidebar");
    const bg = document.getElementById("osisSidebarBg");
    if (sb) sb.classList.add("open");
    if (bg) bg.classList.add("open");
    document.body.style.overflow = "hidden";
    try {
      window.dispatchEvent(new CustomEvent("osis:sidebar-state", { detail: { open: true } }));
    } catch (e) {}
  },

  close() {
    OsisSidebar.sembunyiTip();
    const sb = document.getElementById("osisSidebar");
    const bg = document.getElementById("osisSidebarBg");
    if (sb) sb.classList.remove("open");
    if (bg) bg.classList.remove("open");
    if (
      !document.querySelector(
        ".kal-modal.open, .agenda-form.open, .notulensi-form.open, .proker-form.open, .dokumen-form.open, .task-form.open, .kas-form.open, .evaluasi-form.open, .angg-popup.open",
      )
    ) {
      document.body.style.overflow = "";
    }
    try {
      window.dispatchEvent(new CustomEvent("osis:sidebar-state", { detail: { open: false } }));
    } catch (e) {}
  },

  halamanAktif() {
    const seg = (location.pathname.split("/").pop() || "index")
      .toLowerCase()
      .replace(/\.html?$/, "");
    return seg || "index";
  },

  // Isi judul halaman di top-nav (desktop): ikon + nama dari menu sidebar.
  // Gak ketemu di menu (halaman baru, profil, dsb) -> pakai preset / judul tab.
  perbaruiJudul() {
    const el = document.querySelector(".osis-top-judul");
    if (!el) return;
    const ico = el.querySelector("i");
    const span = el.querySelector("span");
    if (!ico || !span) return;
    const hal = OsisSidebar.halamanAktif();
    if (hal === "profil") {
      ico.className = "fa-solid fa-circle-user";
      span.textContent = "Profil Saya";
      return;
    }
    const item = OsisSidebar.getMenu().find(
      (m) => OsisSidebar.slugHref(m.href) === hal,
    );
    if (item) {
      ico.className = item.icon || "fa-solid fa-file-lines";
      span.textContent = item.label || hal;
      return;
    }
    ico.className = "fa-solid fa-file-lines";
    span.textContent =
      String(document.title || "").split("—")[0].trim() || "OSIS TARPAN ONE";
  },

  pasang() {
    if (!document.body || document.getElementById("osisSidebar")) return;

    document.getElementById("osisNav")?.remove();

    if (!document.getElementById("osisSidebarStyle")) {
      const st = document.createElement("style");
      st.id = "osisSidebarStyle";
      st.textContent = `
                #osisSideBtn { flex-shrink: 0; }
                .osis-sidebar-bg { position: fixed; inset: 0; background: rgba(15,10,11,.55); z-index: 290; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .2s ease, visibility .2s ease; }
                .osis-sidebar-bg.open { opacity: 1; visibility: visible; pointer-events: auto; }
                .osis-sidebar { position: fixed; top: 0; left: 0; bottom: 0; width: min(280px, 86vw); background: var(--white); border-right: 3px solid var(--bd); z-index: 295; transform: translateX(-105%); transition: transform .25s cubic-bezier(.34,1.2,.64,1), width .2s ease; display: flex; flex-direction: column; }
                .osis-sidebar.open { transform: none; }
                .osis-sidebar-head { display: flex; align-items: center; gap: 10px; padding: 12px 13px; border-bottom: 2.5px solid var(--bd); background: var(--white); flex-shrink: 0; }
                .osis-side-head-logo { width: 40px; height: 40px; flex-shrink: 0; }
                .osis-side-head-logo img { height: 100%; width: 100%; object-fit: contain; display: block; }
                .osis-sidebar-head .t { flex: 1; min-width: 0; }
                .osis-sidebar-head h2 { font-size: .92rem; font-weight: 900; letter-spacing: -0.02em; line-height: 1.12; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .osis-side-subrow { display: flex; align-items: center; gap: 6px; margin-top: 3px; min-width: 0; }
                .osis-sidebar-head p { font-size: .56rem; font-weight: 800; letter-spacing: .09em; text-transform: uppercase; color: var(--red); white-space: nowrap; }
                .osis-side-ang { display: inline-block; max-width: 106px; padding: 1px 6px; border: 1.5px solid var(--bd); border-radius: 999px; background: var(--yellow); color: var(--on-yellow); font-size: .55rem; font-weight: 900; letter-spacing: .03em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.3; }
                #osisSideCollapse { display: none; width: 32px; height: 32px; flex-shrink: 0; border: 2px solid var(--bd); border-radius: 9px; background: var(--paper-2); color: var(--ink); font-size: .78rem; cursor: pointer; place-items: center; box-shadow: 1.5px 1.5px 0 var(--sh); transition: transform .12s, box-shadow .12s, background .12s; }
                #osisSideCollapse:hover { background: var(--yellow); color: var(--on-yellow); transform: translate(-1px,-1px); box-shadow: 2.5px 2.5px 0 var(--sh); }
                #osisSideCollapse:active { transform: translate(1px,1px); box-shadow: none; }
                .osis-top-judul { display: none; }

                /* Top Area: Quick Search + Pin Favorit Pribadi */
                .osis-side-top { padding: 10px 11px 6px; display: flex; flex-direction: column; gap: 7px; flex-shrink: 0; background: var(--white); }
                .osis-sidebar.editing .osis-side-top { display: none; }
                .osis-side-search { position: relative; display: flex; align-items: center; gap: 7px; height: 36px; padding: 0 9px 0 11px; border: 2px solid var(--line); border-radius: 11px; background: var(--paper-2); transition: border-color .14s, background .14s, box-shadow .14s; }
                .osis-side-search:focus-within { border-color: var(--bd); background: var(--white); box-shadow: 2px 2px 0 var(--sh); }
                .osis-side-search > i { font-size: .76rem; color: var(--gray); flex-shrink: 0; pointer-events: none; }
                .osis-side-search:focus-within > i { color: var(--red); }
                .osis-side-search input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; font-family: inherit; font-size: .8rem; font-weight: 700; color: var(--ink); }
                .osis-side-search input::-webkit-search-cancel-button { display: none; }
                .osis-side-search .s-kbd { font-size: .62rem; font-weight: 900; padding: 1px 6px; border-radius: 6px; border: 1.5px solid var(--line); background: var(--white); color: var(--gray); line-height: 1.3; pointer-events: none; }
                .osis-side-search:focus-within .s-kbd, .osis-side-search.has-val .s-kbd { display: none; }
                .osis-side-search .s-clr { display: none; width: 20px; height: 20px; border: none; border-radius: 6px; background: rgba(26,19,20,.09); color: var(--ink); font-size: .65rem; cursor: pointer; place-items: center; flex-shrink: 0; }
                .osis-side-search.has-val .s-clr { display: grid; }
                .osis-side-search .s-clr:hover { background: var(--red); color: #fff; }
                #osisSideRailSearch { display: none; width: 40px; height: 38px; margin: 0 auto; border: 2px solid var(--line); border-radius: 11px; background: var(--paper-2); color: var(--ink); font-size: .84rem; cursor: pointer; place-items: center; transition: background .12s, border-color .12s, box-shadow .12s, transform .12s; }
                #osisSideRailSearch:hover { background: var(--yellow); color: var(--on-yellow); border-color: var(--bd); box-shadow: 2px 2px 0 var(--sh); transform: translate(-1px,-1px); }

                /* Strip 1 Baris Pin Favorit Pribadi */
                #osisSidePinWrap[hidden] { display: none !important; }
                .osis-pin-strip { display: flex; align-items: center; gap: 6px; padding: 5px 7px; border-radius: 11px; background: var(--paper-2); border: 1.5px solid var(--line); }
                .osis-pin-strip .pin-lbl { width: 20px; height: 20px; display: grid; place-items: center; font-size: .66rem; color: #d97706; flex-shrink: 0; }
                .osis-pin-strip .pin-list { display: flex; align-items: center; gap: 5px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; padding: 1px; }
                .osis-pin-strip .pin-list::-webkit-scrollbar { display: none; }
                .osis-pin-chip { width: 31px; height: 31px; border-radius: 9px; border: 1.5px solid rgba(26,19,20,.14); background: var(--white); color: var(--ink); display: grid; place-items: center; font-size: .78rem; text-decoration: none; flex-shrink: 0; transition: transform .12s, box-shadow .12s, background .12s, border-color .12s, color .12s; }
                .osis-pin-chip:hover { background: var(--yellow); color: var(--on-yellow); border-color: var(--bd); transform: translate(-1px,-1px); box-shadow: 2px 2px 0 var(--sh); }
                .osis-pin-chip:active { transform: translate(1px,1px); box-shadow: none; }
                .osis-pin-chip.active { background: var(--red); color: #fff; border-color: var(--bd); box-shadow: 2px 2px 0 var(--sh); }

                /* Area Scroll Menu */
                .osis-sidebar nav { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 4px 10px 14px; display: flex; flex-direction: column; gap: 2px; scrollbar-width: thin; scrollbar-color: rgba(26,19,20,.18) transparent; }
                .osis-sidebar nav::-webkit-scrollbar { width: 5px; }
                .osis-sidebar nav::-webkit-scrollbar-thumb { background: rgba(26,19,20,.16); border-radius: 999px; }
                .osis-sidebar nav:hover::-webkit-scrollbar-thumb { background: rgba(26,19,20,.3); }

                /* Dashboard Row di Pucuk Nav */
                .osis-side-dash { display: flex; align-items: center; gap: 10px; padding: 8px 10px; margin: 2px 2px 4px 0; border: 2px solid var(--line); border-radius: 12px; background: var(--paper-2); color: var(--ink); text-decoration: none; transition: transform .12s, box-shadow .12s, background .12s, border-color .12s; }
                .osis-side-dash:hover { background: var(--white); border-color: var(--bd); transform: translate(-1px,-1px); box-shadow: 2.5px 2.5px 0 var(--sh); }
                .osis-side-dash:active { transform: translate(1px,1px); box-shadow: none; }
                .osis-side-dash.active { background: var(--red); color: #fff; border: 2.5px solid var(--bd); box-shadow: 3px 3px 0 var(--sh); }
                .osis-side-dash.active:hover { background: var(--red); transform: none; box-shadow: 3px 3px 0 var(--sh); }
                .osis-side-dash .dic { width: 28px; height: 28px; border-radius: 8px; border: 1.5px solid var(--bd); background: var(--yellow); color: var(--on-yellow); display: grid; place-items: center; font-size: .82rem; flex-shrink: 0; }
                .osis-side-dash .dt { flex: 1; min-width: 0; }
                .osis-side-dash .dt b { display: block; font-size: .85rem; font-weight: 800; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

                /* Collapsible Grup (Accordion) */
                .osis-side-group { display: flex; flex-direction: column; margin-top: 4px; }
                .osis-side-group.first { margin-top: 1px; }
                .osis-side-sec { width: 100%; border: none; background: transparent; font-family: inherit; cursor: pointer; display: flex; align-items: center; gap: 7px; padding: 7px 6px 5px; border-radius: 9px; text-align: left; color: var(--gray); transition: background .12s, color .12s; }
                .osis-side-sec:hover { background: rgba(26,19,20,.045); color: var(--ink); }
                .osis-side-sec .sec-dot { width: 19px; height: 19px; border-radius: 6px; border: 1.5px solid var(--bd); background: var(--sec-bg, var(--paper-2)); color: var(--sec-fg, var(--ink)); display: grid; place-items: center; font-size: .55rem; flex-shrink: 0; }
                .osis-side-sec .sec-lbl { flex: 1; min-width: 0; font-size: .63rem; font-weight: 900; letter-spacing: .1em; text-transform: uppercase; color: var(--ink); opacity: .76; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .osis-side-sec .sec-cnt { font-size: .56rem; font-weight: 800; color: var(--gray); opacity: .8; padding: 0 4px; }
                .osis-side-sec .sec-chev { font-size: .58rem; color: var(--gray); transition: transform .18s ease; flex-shrink: 0; }
                .osis-side-group.is-closed .osis-side-sec .sec-chev { transform: rotate(-90deg); }
                .osis-side-group-body { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .2s cubic-bezier(.34,1.08,.64,1); }
                .osis-side-group.is-closed .osis-side-group-body { grid-template-rows: 0fr; }
                .osis-side-group-inner { overflow: hidden; display: flex; flex-direction: column; gap: 2px; padding: 1px 4px 4px 1px; }

                /* "Quiet List, Loud Active" Menu Row */
                .osis-side-row { position: relative; display: flex; align-items: center; }
                .osis-sidebar-link { flex: 1; min-width: 0; display: flex; align-items: center; gap: 9px; padding: 7px 30px 7px 8px; border: 2px solid transparent; border-radius: 11px; background: transparent; font-size: .84rem; font-weight: 700; text-decoration: none; color: var(--ink); box-shadow: none; transition: background .12s, border-color .12s, box-shadow .12s, color .12s; }
                .osis-side-row:hover .osis-sidebar-link:not(.active) { background: var(--paper-2); }
                .osis-sidebar-link:active { transform: translate(1px, 1px); }
                .osis-sidebar-link .sic { width: 25px; height: 25px; border-radius: 8px; border: 1.5px solid transparent; background: transparent; display: grid; place-items: center; flex-shrink: 0; color: var(--gray); font-size: .85rem; transition: background .12s, border-color .12s, color .12s; }
                .osis-side-row:hover .osis-sidebar-link:not(.active) .sic { color: var(--red); }
                .osis-sidebar-link .slbl { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .osis-sidebar-link.active { background: var(--red); color: #fff; font-weight: 800; border: 2.5px solid var(--bd); box-shadow: 3px 3px 0 var(--sh); }
                .osis-sidebar-link.active .sic { background: var(--yellow); border-color: var(--bd); color: var(--on-yellow); }
                .side-pin-btn { position: absolute; right: 5px; top: 50%; transform: translateY(-50%); width: 23px; height: 23px; border: none; border-radius: 7px; background: transparent; color: var(--gray); font-size: .64rem; cursor: pointer; display: grid; place-items: center; opacity: 0; transition: opacity .12s, background .12s, color .12s; }
                .osis-side-row:hover .side-pin-btn { opacity: .72; }
                .side-pin-btn:hover { opacity: 1 !important; background: rgba(26,19,20,.1); color: var(--ink); }
                .side-pin-btn.pinned { opacity: .78; color: var(--red); }
                .osis-side-row.active .side-pin-btn { color: rgba(255,255,255,.85); }
                .osis-side-row.active .side-pin-btn.pinned { color: var(--yellow); opacity: .95; }
                .osis-side-row.active .side-pin-btn:hover { background: rgba(0,0,0,.2); color: #fff; }
                @media (hover: none) {
                    .side-pin-btn { opacity: .36; }
                    .side-pin-btn.pinned { opacity: .88; }
                }
                .side-search-empty { padding: 18px 10px; text-align: center; font-size: .78rem; font-weight: 700; color: var(--gray); }
                .side-search-empty i { display: block; font-size: 1.2rem; color: var(--red); margin-bottom: 6px; opacity: .75; }

                /* User Dock Footer */
                .osis-sidebar-foot { padding: 9px 10px 11px; border-top: 2.5px solid var(--bd); background: var(--paper); display: flex; flex-direction: column; gap: 7px; flex-shrink: 0; }
                .osis-udock-normal { display: flex; flex-direction: column; gap: 7px; }
                .osis-udock-edit { display: none; gap: 6px; align-items: center; }
                .osis-sidebar.editing .osis-udock-normal { display: none; }
                .osis-sidebar.editing .osis-udock-edit { display: flex; }
                .osis-user-card { display: flex; align-items: center; gap: 9px; padding: 7px 9px; border: 2px solid var(--bd); border-radius: 13px; background: var(--white); color: var(--ink); text-decoration: none; box-shadow: 2.5px 2.5px 0 var(--sh); transition: transform .12s, box-shadow .12s, background .12s; min-width: 0; }
                .osis-user-card:hover { background: var(--paper-2); transform: translate(-1px,-1px); box-shadow: 3.5px 3.5px 0 var(--sh); }
                .osis-user-card:active { transform: translate(1px,1px); box-shadow: 1px 1px 0 var(--sh); }
                .osis-user-card.active { background: var(--red); color: #fff; }
                .osis-user-card .ud-ava { width: 34px; height: 34px; border-radius: 9px; border: 2px solid var(--bd); background: var(--yellow); color: var(--on-yellow); display: grid; place-items: center; font-size: .76rem; font-weight: 900; flex-shrink: 0; overflow: hidden; }
                .osis-user-card .ud-ava img { width: 100%; height: 100%; object-fit: cover; display: block; }
                .osis-user-card .ud-info { flex: 1; min-width: 0; }
                .osis-user-card .ud-info b { display: block; font-size: .8rem; font-weight: 900; line-height: 1.18; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .osis-user-card .ud-info small { display: block; font-size: .63rem; font-weight: 700; color: var(--gray); line-height: 1.2; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .osis-user-card.active .ud-info small { color: rgba(255,255,255,.86); }
                .osis-user-card .ud-arr { font-size: .64rem; color: var(--gray); flex-shrink: 0; }
                .osis-user-card.active .ud-arr { color: var(--yellow); }
                .osis-udock-bar { display: flex; gap: 6px; }
                .osis-udock-btn { flex: 1; min-width: 0; display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 7px; border: 2px solid var(--bd); border-radius: 10px; background: var(--paper-2); color: var(--ink); font-family: inherit; font-size: .72rem; font-weight: 800; text-decoration: none; cursor: pointer; box-shadow: 1.5px 1.5px 0 var(--sh); transition: transform .1s, box-shadow .1s, background .12s, color .12s; white-space: nowrap; }
                .osis-udock-btn i { font-size: .75rem; color: var(--red); transition: color .12s; }
                .osis-udock-btn:hover { background: var(--yellow); color: var(--on-yellow); transform: translate(-1px,-1px); box-shadow: 2.5px 2.5px 0 var(--sh); }
                .osis-udock-btn:hover i { color: var(--on-yellow); }
                .osis-udock-btn:active { transform: translate(1px,1px); box-shadow: none; }

                /* Tombol Mode Editor di Footer */
                .osis-side-atur { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 9px 10px; border: 2.5px solid var(--bd); border-radius: 11px; background: var(--green); color: #fff; font-size: .78rem; font-weight: 900; cursor: pointer; box-shadow: 2px 2px 0 var(--sh); font-family: inherit; }
                .osis-side-atur:active { transform: translate(1px,1px); box-shadow: none; }
                .osis-side-atur.kotor::after { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--yellow); border: 2px solid var(--bd); }
                .osis-side-batal { padding: 9px 11px; border: 2.5px solid var(--bd); border-radius: 11px; background: var(--white); color: var(--ink); font-size: .76rem; font-weight: 800; cursor: pointer; box-shadow: 2px 2px 0 var(--sh); font-family: inherit; }
                .osis-side-batal:active { transform: translate(1px,1px); box-shadow: none; }
                .osis-side-undo { width: 40px; height: 39px; flex-shrink: 0; border: 2.5px solid var(--bd); border-radius: 11px; background: var(--paper-2); color: var(--ink); font-size: .82rem; cursor: pointer; box-shadow: 2px 2px 0 var(--sh); font-family: inherit; display: grid; place-items: center; }
                .osis-side-undo:active:not(:disabled) { transform: translate(1px,1px); box-shadow: none; }
                .osis-side-undo:disabled { opacity: .35; cursor: default; box-shadow: none; }

                /* Floating Tooltip (Rail & Pin Chip) */
                .osis-side-tip { position: fixed; z-index: 340; pointer-events: none; padding: 5px 10px; border-radius: 9px; border: 2px solid var(--bd); background: var(--inv-bg); color: var(--inv-fg); font-size: .74rem; font-weight: 800; line-height: 1.25; white-space: nowrap; box-shadow: 2.5px 2.5px 0 var(--sh); }
                .osis-side-tip[hidden] { display: none !important; }

                /* Mode Editor Drag & Drop */
                .side-edit-row { display: flex; align-items: center; gap: 8px; padding: 7px 6px 7px 10px; border-radius: 12px; cursor: pointer; }
                .side-edit-row:hover { background: rgba(26, 19, 20, .06); }
                .side-edit-row .sic { width: 22px; text-align: center; color: var(--red); flex-shrink: 0; font-size: .95rem; }
                .side-edit-teks { flex: 1; min-width: 0; }
                .side-edit-teks b { display: block; font-size: .82rem; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .side-edit-teks small { display: block; font-size: .64rem; font-weight: 700; color: var(--gray); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .side-chip-super { display: inline-grid; place-items: center; width: 16px; height: 16px; border-radius: 6px; background: var(--yellow); color: var(--on-yellow); font-size: .5rem; margin-left: 6px; vertical-align: 2px; }
                .side-star { width: 28px; height: 28px; flex-shrink: 0; border: 1.5px solid transparent; border-radius: 8px; background: transparent; color: #b8afb1; display: grid; place-items: center; cursor: pointer; font-size: .76rem; transition: background .12s, color .12s, border-color .12s; }
                .side-star:hover { background: rgba(26, 19, 20, .08); color: var(--ink); }
                .side-star.on { background: var(--yellow); color: var(--on-yellow); border-color: var(--bd); box-shadow: 1.5px 1.5px 0 var(--sh); }
                .side-grip { color: var(--gray); flex-shrink: 0; padding: 8px 6px; border-radius: 8px; cursor: grab; touch-action: none; user-select: none; }
                .side-grip:hover { background: rgba(26, 19, 20, .08); color: var(--ink); }
                .side-drag { opacity: .45; background: var(--paper-2); }
                .side-hantu { background: var(--white); border: 2.5px solid var(--bd); border-radius: 12px; box-shadow: 3px 3px 0 var(--sh); overflow: hidden; }
                .side-hantu.side-edit-sec { padding: 10px 12px; }
                .side-drop-atas { box-shadow: 0 -4px 0 var(--red); }
                .side-drop-bawah { box-shadow: 0 4px 0 var(--red); }
                .osis-sidebar.editing .side-edit-row, .osis-sidebar.editing .side-edit-sec { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
                .side-edit-sec { display: flex; align-items: center; gap: 6px; font-size: .62rem; font-weight: 900; letter-spacing: .1em; text-transform: uppercase; color: var(--gray); padding: 12px 6px 3px; }
                .side-edit-sec .cnt { margin-left: auto; background: var(--paper-2); border-radius: 999px; padding: 1px 8px; font-size: .58rem; }
                .side-grup-grip { color: var(--gray); flex-shrink: 0; padding: 6px; margin: -6px 0; border-radius: 7px; cursor: grab; touch-action: none; user-select: none; font-size: .6rem; }
                .side-grup-grip:hover { background: rgba(26, 19, 20, .08); color: var(--ink); }
                .side-sec-pen { border: none; background: none; color: var(--gray); cursor: pointer; font-size: .6rem; padding: 3px 5px; border-radius: 7px; }
                .side-sec-pen:hover { color: var(--ink); background: rgba(26, 19, 20, .08); }
                .side-add-big { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; padding: 10px; margin-bottom: 4px; border: 2px solid var(--bd); border-radius: 11px; background: var(--yellow); font-size: .8rem; font-weight: 900; color: var(--on-yellow); cursor: pointer; font-family: inherit; box-shadow: 2px 2px 0 var(--sh); }
                .side-add-big:hover { filter: brightness(.97); }
                .side-tools { display: flex; gap: 8px; margin: 6px 0 4px; }
                .side-tools .side-add-big { flex: 1; width: auto; margin-bottom: 0; }
                .side-info { width: 42px; flex-shrink: 0; border: 2px solid var(--bd); border-radius: 11px; background: var(--paper-2); color: var(--ink); font-size: .85rem; cursor: pointer; box-shadow: 2px 2px 0 var(--sh); font-family: inherit; }
                .side-info:active { transform: translate(1px, 1px); box-shadow: none; }
                .side-edit-pen { color: var(--gray); flex-shrink: 0; padding: 8px 6px; border-radius: 8px; cursor: pointer; }
                .side-edit-pen:hover { color: var(--ink); background: rgba(26, 19, 20, .08); }
                .side-reset { border: none; background: none; color: var(--red-dark); font-size: .7rem; font-weight: 800; cursor: pointer; text-decoration: underline; font-family: inherit; padding: 10px 4px; margin-top: 4px; }
                .side-hint { font-size: .68rem; font-weight: 600; color: var(--gray); line-height: 1.4; }
                .uni-overlay { z-index: 320; }
                .uni-box.uni-tall .uni-form-container { flex: 1; min-height: 0; overflow-y: auto; padding: 0 18px 4px; margin-bottom: 8px; }
                .uni-box.uni-tall .uni-actions { flex-shrink: 0; margin: 0 18px 16px; }
                .uni-ikon-baris { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
                .uni-ikon-prev { width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; border: 2.5px solid var(--bd); border-radius: 12px; background: var(--paper); font-size: 1.05rem; color: var(--ink); }
                .uni-ikon-toggle { display: inline-flex; align-items: center; gap: 7px; border: 2.5px solid var(--bd); border-radius: 10px; background: var(--white); font-family: inherit; font-size: .74rem; font-weight: 900; color: var(--ink); padding: 9px 12px; cursor: pointer; }
                .uni-ikon-toggle:hover { background: var(--paper-2); }
                .uni-ikon-grid { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; padding: 8px; background: var(--paper-2); border-radius: 12px; }
                .uni-ikon-grid[hidden] { display: none; }
                .uni-ikon-chip { width: 36px; height: 36px; border: none; border-radius: 10px; background: var(--white); cursor: pointer; display: grid; place-items: center; font-size: .82rem; color: var(--ink); }
                .uni-ikon-chip:hover { filter: brightness(.94); }
                .uni-ikon-chip.on { background: var(--inv-bg); color: var(--yellow); }
                .uni-hapus { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; margin-top: 14px; padding: 10px; border: 2.5px solid var(--bd); border-radius: 12px; background: #ffe9e9; color: var(--red-dark); font-family: inherit; font-size: .78rem; font-weight: 900; cursor: pointer; }
                .uni-hapus:hover { background: #ffdcdc; }
                .uni-hint { margin: 6px 0 0; font-size: .68rem; color: var(--gray); line-height: 1.35; }

                /* Desktop Static & Mini Rail (72px) */
                @media (min-width: 900px) {
                    body.osis-side-static { padding-left: 280px; }
                    body.osis-side-static.osis-side-anim { transition: padding-left .2s ease; }
                    body.osis-side-static.osis-side-edit-wide { padding-left: 384px; }
                    body.osis-side-static .osis-sidebar { width: 280px; transform: none; transition: width .2s ease; }
                    body.osis-side-static .osis-sidebar.editing { width: min(384px, 94vw); }
                    body.osis-side-static #osisSideBtn { display: none; }
                    body.osis-side-static .top-nav .brand { display: none; }
                    body.osis-side-static .top-nav { height: 76.4px; }
                    body.osis-side-static .osis-sidebar-head { height: 76.4px; }
                    body.osis-side-static #osisSideCollapse { display: grid; }
                    body.osis-side-static .osis-sidebar.editing #osisSideCollapse { display: none; }
                    body.osis-side-static .osis-top-judul { display: flex; align-items: center; gap: 10px; min-width: 0; }
                    body.osis-side-static .osis-top-judul i { color: var(--red); font-size: 1.25rem; }
                    body.osis-side-static .osis-top-judul span { font-size: 1.45rem; font-weight: 900; letter-spacing: -0.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                    body.osis-side-static .osis-sidebar-bg { display: none !important; }
                    body.osis-side-static #osisSideClose { display: none; }

                    /* Mode Mini Rail 72px */
                    html.osis-side-rail:not(.osis-side-editing) body.osis-side-static { padding-left: 72px; }
                    html.osis-side-rail:not(.osis-side-editing) body.osis-side-static .osis-sidebar { width: 72px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-sidebar-head { justify-content: center; padding: 12px 8px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-head-logo,
                    html.osis-side-rail:not(.osis-side-editing) .osis-sidebar-head .t { display: none; }
                    html.osis-side-rail:not(.osis-side-editing) #osisSideCollapse { width: 38px; height: 38px; font-size: .86rem; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-top { padding: 8px 8px 4px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-search,
                    html.osis-side-rail:not(.osis-side-editing) #osisSidePinWrap { display: none !important; }
                    html.osis-side-rail:not(.osis-side-editing) #osisSideRailSearch { display: grid; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-sidebar nav { padding: 4px 8px 12px; align-items: center; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-dash { width: 42px; height: 42px; padding: 0; margin: 2px auto 4px; justify-content: center; border-radius: 12px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-dash .dt { display: none; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-dash .dic { border: none; background: transparent; color: var(--ink); width: auto; height: auto; font-size: .96rem; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-dash.active .dic { color: #fff; background: transparent; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-group { width: 100%; align-items: center; margin-top: 4px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-group::before { content: ""; display: block; width: 26px; height: 2px; border-radius: 2px; background: var(--line); margin: 3px auto 5px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-group.first::before { display: none; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-sec { display: none; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-group.is-closed .osis-side-group-body { grid-template-rows: 1fr; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-group-inner { padding: 1px 2px 3px; align-items: center; width: 100%; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-side-row { width: 100%; justify-content: center; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-sidebar-link { flex: 0 0 42px; width: 42px; height: 42px; padding: 0; justify-content: center; border-radius: 12px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-sidebar-link .slbl,
                    html.osis-side-rail:not(.osis-side-editing) .side-pin-btn { display: none !important; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-sidebar-link .sic { width: auto; height: auto; border: none; background: transparent; font-size: .95rem; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-sidebar-link.active .sic { color: #fff; background: transparent; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-sidebar-foot { padding: 8px 8px 10px; align-items: center; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-udock-normal { width: 100%; align-items: center; gap: 6px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-user-card { width: 42px; height: 42px; padding: 0; justify-content: center; border-radius: 12px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-user-card .ud-info,
                    html.osis-side-rail:not(.osis-side-editing) .osis-user-card .ud-arr { display: none; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-user-card .ud-ava { width: 100%; height: 100%; border: none; border-radius: 10px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-udock-bar { flex-direction: column; width: 100%; align-items: center; gap: 5px; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-udock-btn { flex: 0 0 auto; width: 40px; height: 36px; padding: 0; }
                    html.osis-side-rail:not(.osis-side-editing) .osis-udock-btn span { display: none; }
                }
            `;
      const darkLink = document.querySelector('link[href*="dark.css"]');
      if (darkLink && darkLink.parentNode) darkLink.parentNode.insertBefore(st, darkLink);
      else document.head.appendChild(st);
    }

    // Mode desktop & rail dipasang duluan sebelum sidebar dibuat.
    OsisSidebar.terapkanMode();

    const header = document.querySelector("header.top-nav");
    if (header && !document.getElementById("osisSideBtn")) {
      const btn = document.createElement("button");
      btn.className = "icon-btn";
      btn.id = "osisSideBtn";
      btn.title = "Menu OSIS";
      btn.innerHTML = "<i class=\"fa-solid fa-bars\"></i>";
      btn.addEventListener("click", () => OsisSidebar.toggle());
      header.prepend(btn);
    }
    // Judul halaman di top-nav (desktop): elemen disiapin di sini, isinya dari renderMenu.
    const brand = header && header.querySelector(".brand");
    if (header && brand && !header.querySelector(".osis-top-judul")) {
      const jdl = document.createElement("div");
      jdl.className = "osis-top-judul";
      jdl.innerHTML = "<i class=\"fa-solid fa-grip\"></i><span></span>";
      brand.insertAdjacentElement("afterend", jdl);
    }

    const bg = document.createElement("div");
    bg.className = "osis-sidebar-bg";
    bg.id = "osisSidebarBg";
    bg.addEventListener("click", () => OsisSidebar.close());
    let sideLogoSrc = "../assets/icons/icon-192.png";
    try {
      const cachedLogo = localStorage.getItem("osis_side_logo_v1");
      if (cachedLogo && cachedLogo.startsWith("data:image/")) sideLogoSrc = cachedLogo;
    } catch (e) {}
    const sb = document.createElement("aside");
    sb.className = "osis-sidebar";
    sb.id = "osisSidebar";
    sb.setAttribute("aria-label", "Menu OSIS");
    sb.innerHTML = `
            <div class="osis-sidebar-head">
                <div class="osis-side-head-logo"><img id="osisSideLogoImg" src="${sideLogoSrc}" width="40" height="40" decoding="sync" alt="Logo OSIS" /></div>
                <div class="t">
                    <h2>OSIS TARPAN ONE</h2>
                    <div class="osis-side-subrow">
                        <p>Panel Pengurus</p>
                        <span class="osis-side-ang" id="osisSideAng" style="display:none"></span>
                    </div>
                </div>
                <button type="button" id="osisSideCollapse" title="Kecilkan Sidebar ["><i class="fa-solid fa-angles-left"></i></button>
                <button class="icon-btn" id="osisSideClose" title="Tutup" style="width:34px; height:34px; flex-shrink:0"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="osis-side-top">
                <label class="osis-side-search" id="osisSideSearchWrap">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="search" id="osisSideSearch" placeholder="Cari menu..." autocomplete="off" spellcheck="false" />
                    <span class="s-kbd">/</span>
                    <button type="button" class="s-clr" id="osisSideSearchClear" title="Bersihkan pencarian" aria-label="Bersihkan pencarian"><i class="fa-solid fa-xmark"></i></button>
                </label>
                <button type="button" id="osisSideRailSearch" data-tip="Cari Menu (/)" aria-label="Cari Menu"><i class="fa-solid fa-magnifying-glass"></i></button>
                <div id="osisSidePinWrap" hidden></div>
            </div>
            <nav id="osisSideNav"></nav>
            <div class="osis-sidebar-foot">
                <div class="osis-udock-normal">
                    <a href="profil" class="osis-user-card" id="osisSideUserCard" data-tip="Profil Saya">
                        <span class="ud-ava" id="osisSideUserAva">O</span>
                        <span class="ud-info">
                            <b id="osisSideUserName">Pengurus OSIS</b>
                            <small id="osisSideUserRole">Panel Pengurus</small>
                        </span>
                        <i class="fa-solid fa-chevron-right ud-arr"></i>
                    </a>
                    <div class="osis-udock-bar">
                        <a href="../index#/" class="osis-udock-btn" data-tip="Beranda Publik"><i class="fa-solid fa-house"></i><span>Beranda</span></a>
                        <a href="../pengaturan?from=osis" class="osis-udock-btn" data-tip="Pengaturan"><i class="fa-solid fa-sliders"></i><span>Setelan</span></a>
                        <button type="button" class="osis-udock-btn" id="osisSideAtur" data-tip="Atur Susunan Menu" style="display:none"><i class="fa-solid fa-pen-ruler"></i><span>Atur</span></button>
                    </div>
                </div>
                <div class="osis-udock-edit">
                    <button class="osis-side-atur" id="osisSideSimpan" type="button"><i class="fa-solid fa-check"></i><span>Simpan</span></button>
                    <button class="osis-side-batal" id="osisSideBatal" type="button">Batal</button>
                    <button class="osis-side-undo" id="osisSideUndo" type="button" title="Batalkan aksi terakhir"><i class="fa-solid fa-rotate-left"></i></button>
                </div>
            </div>`;
    document.body.appendChild(bg);
    document.body.appendChild(sb);
    const sideImg = sb.querySelector("#osisSideLogoImg");
    if (sideImg && !sideLogoSrc.startsWith("data:image/")) {
      const simpanSideLogo = () => {
        try {
          if (!sideImg.naturalWidth || !sideImg.naturalHeight) return;
          const h = 96;
          const w = Math.max(1, Math.round(sideImg.naturalWidth * (h / sideImg.naturalHeight)));
          const cv = document.createElement("canvas");
          cv.width = w;
          cv.height = h;
          cv.getContext("2d").drawImage(sideImg, 0, 0, w, h);
          let data = cv.toDataURL("image/webp", 0.92);
          if (!data || !data.startsWith("data:image/")) data = cv.toDataURL("image/png");
          if (data && data.length < 60000) localStorage.setItem("osis_side_logo_v1", data);
        } catch (e) {}
      };
      if (sideImg.complete && sideImg.naturalWidth) simpanSideLogo();
      else sideImg.addEventListener("load", simpanSideLogo, { once: true });
    }
    // Ingat posisi scroll sidebar (session) biar gak balik ke atas pas pindah halaman.
    const navEl = sb.querySelector("#osisSideNav");
    let tScroll = null;
    navEl.addEventListener("scroll", () => {
      OsisSidebar.sembunyiTip();
      clearTimeout(tScroll);
      tScroll = setTimeout(() => {
        try {
          sessionStorage.setItem(OsisSidebar.KUNCI_SCROLL, String(navEl.scrollTop));
        } catch (e) {}
      }, 120);
    });
    window.addEventListener("pagehide", () => {
      try {
        sessionStorage.setItem(OsisSidebar.KUNCI_SCROLL, String(navEl.scrollTop));
      } catch (e) {}
    });

    // Delegasi klik akordeon grup & tombol pin favorit pribadi di nav
    navEl.addEventListener("click", (e) => {
      if (OsisSidebar.editMode) return;
      const pinBtn = e.target.closest(".side-pin-btn");
      if (pinBtn) {
        e.preventDefault();
        e.stopPropagation();
        OsisSidebar.togglePin(pinBtn.dataset.pin);
        return;
      }
      const secBtn = e.target.closest(".osis-side-sec");
      if (secBtn) {
        e.preventDefault();
        OsisSidebar.toggleGrup(secBtn.dataset.grup);
      }
    });

    // Pencarian cepat menu
    const sInp = sb.querySelector("#osisSideSearch");
    const sWrap = sb.querySelector("#osisSideSearchWrap");
    const sClr = sb.querySelector("#osisSideSearchClear");
    const sinkronCari = () => {
      const q = String(sInp.value || "");
      OsisSidebar.searchQuery = q;
      sWrap.classList.toggle("has-val", !!q.trim());
      OsisSidebar.renderMenu();
    };
    sInp.addEventListener("input", sinkronCari);
    sInp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const first = navEl.querySelector("a.osis-side-dash, a.osis-sidebar-link");
        if (first && first.getAttribute("href")) {
          e.preventDefault();
          location.href = first.getAttribute("href");
        }
      } else if (e.key === "Escape" && sInp.value) {
        e.preventDefault();
        e.stopPropagation();
        sInp.value = "";
        sinkronCari();
      }
    });
    sClr.addEventListener("click", (e) => {
      e.preventDefault();
      sInp.value = "";
      sinkronCari();
      sInp.focus();
    });
    sb.querySelector("#osisSideRailSearch").addEventListener("click", () => {
      OsisSidebar.setCollapsed(false);
      requestAnimationFrame(() => sInp.focus());
    });

    // Tooltip melayang untuk mode Mini Rail & chip Pin Favorit
    sb.addEventListener("pointerover", (e) => {
      if (e.pointerType === "touch") return;
      const t = e.target && e.target.closest ? e.target.closest("[data-tip]") : null;
      if (!t || !sb.contains(t)) return OsisSidebar.sembunyiTip();
      const teks = t.getAttribute("data-tip") || "";
      if (!teks) return OsisSidebar.sembunyiTip();
      const pos = t.getAttribute("data-tip-pos") || "";
      if (pos === "bottom") {
        OsisSidebar.tampilTip(t, teks, "bottom");
      } else if (OsisSidebar.isRailDesktop()) {
        OsisSidebar.tampilTip(t, teks, "right");
      } else {
        OsisSidebar.sembunyiTip();
      }
    });
    sb.addEventListener("pointerleave", () => OsisSidebar.sembunyiTip());
    sb.addEventListener("click", () => OsisSidebar.sembunyiTip());

    if (!OsisSidebar.serverMenu) {
      const awal = OsisSidebar.bacaCache();
      if (awal) OsisSidebar.serverMenu = awal;
    }
    OsisSidebar.perbaruiTombolCollapse();
    OsisSidebar.perbaruiAngkatan();
    OsisSidebar.perbaruiUserDock();
    OsisSidebar.renderMenu();

    sb.querySelector("#osisSideCollapse").addEventListener("click", () =>
      OsisSidebar.toggleCollapse(),
    );
    sb.querySelector("#osisSideClose").addEventListener("click", () =>
      OsisSidebar.close(),
    );
    sb.querySelector("#osisSideAtur").addEventListener("click", () =>
      OsisSidebar.toggleAtur(),
    );
    sb.querySelector("#osisSideSimpan").addEventListener("click", () =>
      OsisSidebar.toggleAtur(),
    );
    sb.querySelector("#osisSideBatal").addEventListener("click", () =>
      OsisSidebar.toggleAtur(true),
    );
    sb.querySelector("#osisSideUndo").addEventListener("click", () =>
      OsisSidebar.undo(),
    );
    // Long-press di HP jangan buka menu konteks pas mode atur.
    sb.addEventListener("contextmenu", (e) => {
      if (OsisSidebar.editMode) e.preventDefault();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (document.querySelector(".uni-overlay")) return; // biarin popup yang nutup
        if (OsisSidebar.editMode) OsisSidebar.toggleAtur(true);
        else OsisSidebar.close();
        return;
      }
      const tag = (e.target && e.target.tagName) || "";
      const diInput =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        !!(e.target && e.target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (document.querySelector(".uni-overlay")) return;
        e.preventDefault();
        if (window.innerWidth < 900) OsisSidebar.open();
        else if (OsisSidebar.isCollapsed()) OsisSidebar.setCollapsed(false);
        requestAnimationFrame(() => sInp.focus());
        return;
      }
      if (diInput || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "[" && window.innerWidth >= 900 && !OsisSidebar.editMode) {
        e.preventDefault();
        OsisSidebar.toggleCollapse();
      } else if (e.key === "/" && !OsisSidebar.editMode && sb.classList.contains("open") || (e.key === "/" && window.innerWidth >= 900 && !OsisSidebar.editMode)) {
        if (document.querySelector(".uni-overlay, .kal-modal.open, .agenda-form.open")) return;
        e.preventDefault();
        if (OsisSidebar.isCollapsed()) OsisSidebar.setCollapsed(false);
        requestAnimationFrame(() => sInp.focus());
      }
    });
    if (typeof getSidebarMenu === "function") {
      OsisSidebar.sinkronAsync();
    }
    window.addEventListener("osis:angkatan-ready", () => {
      OsisSidebar.perbaruiAngkatan();
      OsisSidebar.perbaruiUserDock();
    });
    // Animasi geser padding nyala abis frame pertama — biar pas load gak nge-slide.
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("osis-side-anim")));
    window.addEventListener("resize", () => OsisSidebar.terapkanMode());
  },

  sinkronAsync() {
    if (OsisSidebar._sudahSinkron) return;
    if (typeof getSidebarMenu !== "function") return;
    OsisSidebar._sudahSinkron = true;
    OsisSidebar.muat();
    OsisSidebar.perbaruiUserDock();
    if (typeof OsisAuth !== "undefined" && OsisAuth.refreshAkses) {
      const jmlSebelum = OsisSidebar.menuTampil().length;
      const aturSebelum = OsisSidebar.bisaAtur();
      OsisAuth.refreshAkses()
        .then(() => {
          OsisSidebar.perbaruiAngkatan();
          OsisSidebar.perbaruiUserDock();
          if (
            OsisSidebar.menuTampil().length !== jmlSebelum ||
            OsisSidebar.bisaAtur() !== aturSebelum
          ) {
            OsisSidebar.renderMenu();
          } else {
            OsisSidebar.renderPins();
          }
        })
        .catch(() => {});
    }
  },

  // Badge angkatan aktif di header sidebar (ambil dari OsisAuth atau cache lokal).
  perbaruiAngkatan() {
    const el = document.getElementById("osisSideAng");
    if (!el) return;
    let teks = "";
    try {
      let obj =
        typeof OsisAuth !== "undefined" && OsisAuth.getAngkatanAktifObj
          ? OsisAuth.getAngkatanAktifObj()
          : null;
      if (!obj) {
        const u = OsisSidebar._userLokal();
        if (u && u.mode === "osis") {
          const a = OsisSidebar._aksesLokal();
          const list = JSON.parse(localStorage.getItem("osis_angkatan_list") || "[]");
          const jab = String(u.jabatan || "").trim().toUpperCase();
          const ang = String(u.angkatan || "").trim().toUpperCase();
          const lintas =
            a && typeof a.lintas_angkatan === "boolean"
              ? a.lintas_angkatan
              : !!(
                  (a && a.super) ||
                  (typeof u.lintas_angkatan === "boolean" ? u.lintas_angkatan : jab === "PEMBINA" || ang === "PEMBINA")
                );
          let id = !lintas ? Number((a && a.angkatan_id) || u.angkatan_id || 0) : Number(localStorage.getItem("osis_angkatan_aktif") || 0);
          if (lintas && !(id > 0 && (!Array.isArray(list) || !list.length || list.some((x) => Number(x.id) === id)))) {
            id = u.angkatan_id ? Number(u.angkatan_id) : 0;
            if (!id && Array.isArray(list) && list.length) {
              const yr = new Date().getFullYear();
              const pick = list.find((x) => x.aktif && Number(x.tahun) === yr) || list.find((x) => x.aktif) || list[0];
              if (pick && pick.id) id = Number(pick.id);
            }
          }
          const hit = id && Array.isArray(list) ? list.find((x) => Number(x.id) === id) : null;
          obj = hit || { id: id || null, nama: String(u.angkatan || "").trim(), kode: "" };
        }
      }
      teks = String((obj && (obj.nama || obj.kode)) || "").trim();
    } catch (e) {}
    const nextDisp = teks ? "" : "none";
    if (el.textContent !== teks) el.textContent = teks;
    if (el.style.display !== nextDisp) el.style.display = nextDisp;
  },

  // ---- mode atur (hanya pengelola Site / super_admin) ----
  // Masuk = mulai draf lokal. Tombol "Simpan" = simpan, Batal/Esc = batalin.
  toggleAtur(forceClose) {
    if (!forceClose && !OsisSidebar.bisaAtur()) {
      if (typeof showToast === "function")
        showToast("Hanya super_admin yang bisa mengatur sidebar.", "error");
      return;
    }
    const keluar = OsisSidebar.editMode;
    if (!keluar && forceClose) return; // Esc pas gak mode atur: gak ada yang ditutup
    const draft = Array.isArray(OsisSidebar.draft) ? OsisSidebar.draft : null;
    OsisSidebar.editMode = !keluar;
    OsisSidebar.editIndex = -1;
    OsisSidebar.draft = keluar ? null : OsisSidebar.menuTersimpan();
    OsisSidebar._undo = []; // riwayat undo cuma buat sesi atur ini
    OsisSidebar.sembunyiTip();
    const sb = document.getElementById("osisSidebar");
    if (sb) sb.classList.toggle("editing", OsisSidebar.editMode);
    document.documentElement.classList.toggle("osis-side-editing", OsisSidebar.editMode);
    document.body.classList.toggle("osis-side-edit-wide", OsisSidebar.editMode);
    if (keluar) {
      const berubah =
        draft && !OsisSidebar.menuSama(draft, OsisSidebar.menuTersimpan());
      if (berubah && !forceClose) {
        // Tombol "Simpan": semua perubahan draf dikirim (upload di belakang).
        OsisSidebar.simpanKeServer(draft, "Sidebar disimpan.");
        return; // simpanKeServer udah render + tandai tombol
      }
      if (berubah && typeof showToast === "function")
        showToast("Perubahan dibatalkan (belum disimpan).", "error");
    }
    OsisSidebar.renderMenu();
    OsisSidebar.tandaiKotor();
  },

  geser(i, dir) {
    const penuh = OsisSidebar.getMenu();
    const j = i + dir;
    if (i < 0 || j < 0 || j >= penuh.length) return;
    const tmp = penuh[i];
    penuh[i] = penuh[j];
    penuh[j] = tmp;
    OsisSidebar.terapkanDraft(penuh);
  },

  async hapus(i) {
    const penuh = OsisSidebar.getMenu();
    const target = penuh[i];
    if (!target) return;
    if (penuh.length <= 1) {
      if (typeof showToast === "function")
        showToast("Menu tidak boleh kosong semua.", "error");
      return;
    }
    let yakin = true;
    try {
      yakin = (typeof showPopup === "function")
        ? !!(await showPopup("Hapus menu \"" + target.label + "\" dari sidebar?", "confirm"))
        : true;
    } catch (e) { yakin = true; }
    if (!yakin) return;
    penuh.splice(i, 1);
    OsisSidebar.editIndex = -1;
    OsisSidebar.terapkanDraft(penuh);
  },

  // Form tambah/edit lewat showPopup (sama kayak ubah nama grup).
  async mulaiEdit(i) {
    if (Date.now() - (OsisSidebar._baruDrag || 0) < 350) return; // abis drag
    const items = OsisSidebar.getMenu();
    if (i >= 0 && !items[i]) return;
    if (typeof showPopup !== "function") return;
    const src = i >= 0 ? items[i] : null;
    let hasil = null;
    try {
      const janji = showPopup(
        src ? "Ubah \"" + src.label + "\"." : "Tambahkan menu baru ke sidebar.",
        "form",
        {
          title: src ? "Edit Menu" : "Tambah Menu",
          tall: true,
          icon: src
            ? "<i class=\"fa-solid fa-pen\"></i>"
            : "<i class=\"fa-solid fa-plus\"></i>",
          fields: [
            {
              name: "judul",
              label: "Nama menu",
              type: "text",
              placeholder: "cth: Notulensi",
              value: src ? src.label : "",
            },
            {
              name: "href",
              label: "Tujuan (nama file tanpa .html / link)",
              type: "text",
              placeholder: "cth: notulensi",
              value: src ? src.href : "",
            },
            {
              name: "grup",
              label: "Grup (judul pemisah, opsional)",
              type: "select",
              value: src ? String(src.grup || "") : "",
              options: OsisSidebar.opsiGrup(src ? String(src.grup || "") : ""),
            },
            {
              name: "ikon",
              label: "Ikon (class Font Awesome)",
              type: "text",
              placeholder: "cth: fa-solid fa-link",
              value: src ? src.icon : "fa-solid fa-link",
            },
            {
              name: "populer",
              label: "Favorit Bawaan (seed awal untuk pengurus)",
              type: "select",
              value: src && src.populer ? "1" : "0",
              options: [
                { value: "0", label: "Tidak (hanya tampil di grup)" },
                { value: "1", label: "Ya — jadikan Favorit Bawaan" },
              ],
            },
          ],
        },
      );
      // Preset ikon + dropdown grup, disuntik abis popup-nya kebentuk.
      OsisSidebar.pasangIkonPicker("uniInput_ikon");
      OsisSidebar.pasangGrupPicker();
      if (src) OsisSidebar.pasangHapusPopup(i); // tombol hapus di popup
      hasil = await janji;
    } catch (e) {
      hasil = null;
    }
    if (!hasil || typeof hasil !== "object") return; // batal
    const judul = String(hasil.judul || "").trim();
    let href = String(hasil.href || "").trim();
    const ikon = String(hasil.ikon || "").trim() || "fa-solid fa-link";
    const populer = String(hasil.populer || "") === "1";
    let grup = String(hasil.grup || "").trim();
    if (grup === "__baru__") {
      const inp = document.getElementById("uniInput_grupBaru");
      grup = inp ? String(inp.value || "").trim().slice(0, 40) : "";
      if (!grup) {
        if (typeof showToast === "function")
          showToast("Isi nama grup barunya dulu.", "error");
        return;
      }
      // Nama sama (beda kapital) = ikut grup yang sudah ada.
      const ada = OsisSidebar.getMenu().find(
        (m) =>
          String(m.grup || "").trim().toLowerCase() === grup.toLowerCase(),
      );
      if (ada) grup = String(ada.grup || "").trim();
    }
    // Khusus super admin otomatis dari grup "Super Admin".
    const superOnly = grup.toLowerCase() === "super admin";
    if (!judul) {
      if (typeof showToast === "function")
        showToast("Isi nama menu dulu.", "error");
      return;
    }
    if (!href) {
      if (typeof showToast === "function")
        showToast("Isi tujuan/link menu.", "error");
      return;
    }
    href = href.replace(/\.html?$/i, "").replace(/^\.\//, "");
    const penuh = OsisSidebar.getMenu();
    if (src) {
      const grupLama = String(src.grup || "").trim();
      penuh[i] = { href, label: judul, icon: ikon, super: superOnly, grup, populer };
      OsisSidebar.terapkanDraft(
        grup !== grupLama ? OsisSidebar.rapikanGrup(penuh, i) : penuh,
      );
    } else {
      const duplikat = penuh.some(
        (x) => String(x.href).toLowerCase() === href.toLowerCase(),
      );
      if (duplikat) {
        if (typeof showToast === "function")
          showToast("Link itu sudah ada di sidebar.", "error");
        return;
      }
      penuh.push({ href, label: judul, icon: ikon, super: superOnly, grup, populer });
      OsisSidebar.terapkanDraft(
        OsisSidebar.rapikanGrup(penuh, penuh.length - 1),
      );
    }
  },

  togglePopuler(i) {
    const penuh = OsisSidebar.getMenu();
    if (!penuh[i]) return;
    penuh[i].populer = !penuh[i].populer;
    OsisSidebar.terapkanDraft(penuh);
  },

  bukaTambah() {
    OsisSidebar.mulaiEdit(-1);
  },

  // Info cara pakai mode atur.
  infoAtur() {
    if (typeof showPopup !== "function") return;
    showPopup(
      "Mode atur — klik baris buat edit, klik bintang (★) buat jadikan Favorit Bawaan pengurus, tahan di kartunya buat geser urutan. Garis merah = posisi akhir item: taruh tepat di bawah kepala grup biar jadi item pertama grup itu, atau tepat di atas kepala grup biar jadi item terakhir grup sebelumnya. Perubahan disimpen pas pencet \"Simpan\".",
      "info",
    );
  },

  // Preset ikon + preview, disuntik ke grup field "Ikon" di popup form.
  // Preset-nya sengaja disembunyiin - muncul cuma kalau tombolnya diklik.
  pasangIkonPicker(idInput) {
    const inp = document.getElementById(idInput);
    if (!inp || !inp.parentNode) return;
    const wrap = document.createElement("div");
    wrap.className = "uni-ikon-wrap";
    wrap.innerHTML =
      "<div class=\"uni-ikon-baris\">" +
      "<span class=\"uni-ikon-prev\"><i class=\"fa-solid fa-link\"></i></span>" +
      "<button type=\"button\" class=\"uni-ikon-toggle\"><i class=\"fa-solid fa-grip\"></i> Pilih dari preset</button>" +
      "</div>" +
      "<div class=\"uni-ikon-grid\" hidden>" +
      OsisSidebar.ICONS.map(
        (c) =>
          "<button type=\"button\" class=\"uni-ikon-chip\" data-ikon=\"" +
          OsisSidebar.esc(c) +
          "\" title=\"" +
          OsisSidebar.esc(c) +
          "\"><i class=\"" +
          OsisSidebar.esc(c) +
          "\"></i></button>",
      ).join("") +
      "</div>";
    inp.parentNode.appendChild(wrap);
    const prev = wrap.querySelector(".uni-ikon-prev i");
    const grid = wrap.querySelector(".uni-ikon-grid");
    const perbarui = () => {
      const v = String(inp.value || "").trim() || "fa-solid fa-link";
      prev.className = v;
      grid.querySelectorAll(".uni-ikon-chip").forEach((b) =>
        b.classList.toggle("on", b.dataset.ikon === v),
      );
    };
    inp.addEventListener("input", perbarui);
    wrap
      .querySelector(".uni-ikon-toggle")
      .addEventListener("click", () => {
        grid.hidden = !grid.hidden;
      });
    grid.addEventListener("click", (e) => {
      const b =
        e.target && e.target.closest ? e.target.closest(".uni-ikon-chip") : null;
      if (!b) return;
      inp.value = b.dataset.ikon;
      perbarui();
    });
    perbarui();
  },

  // Tombol hapus di popup edit (dulu di baris; sekarang di dalem popup).
  // Klik = tutup popup, terus munculin konfirmasi hapus yang lama.
  pasangHapusPopup(i) {
    const box = document.querySelector(".uni-overlay .uni-form-container");
    if (!box) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "uni-hapus";
    btn.innerHTML =
      "<i class=\"fa-solid fa-trash\"></i> Hapus menu ini";
    btn.addEventListener("click", () => {
      if (typeof window.closePopup === "function") window.closePopup();
      OsisSidebar.hapus(i);
    });
    box.appendChild(btn);
  },

  // Opsi dropdown "Grup": tanpa grup + grup yang sudah ada (urutan draf)
  // + opsi "+ Tambah grup baru…".
  opsiGrup(nilaiSkrg) {
    const opsi = [{ value: "", label: "(Tanpa grup)" }];
    const ada = [];
    (OsisSidebar.getMenu() || []).forEach((m) => {
      const g = String((m && m.grup) || "").trim();
      if (g && ada.indexOf(g) < 0) ada.push(g);
    });
    ada.forEach((g) => opsi.push({ value: g, label: g }));
    const v = String(nilaiSkrg || "").trim();
    if (v && v !== "__baru__" && ada.indexOf(v) < 0)
      opsi.push({ value: v, label: v });
    opsi.push({ value: "__baru__", label: "+ Tambah grup baru…" });
    return opsi;
  },

  // Abis grup 1 item diubah: bikin dia nyatu sama blok grup barunya
  // (nempel di paling bawah grup itu). Grup baru/kosong = biarin di posisi.
  rapikanGrup(items, idx) {
    const it = items[idx];
    if (!it) return items;
    const g = String(it.grup || "").trim();
    if (!g) return items;
    let ada = false;
    const sisa = items.filter((m, k) => {
      if (k === idx) return false;
      if (String(m.grup || "").trim() === g) ada = true;
      return true;
    });
    if (!ada) return items;
    let pos = -1;
    sisa.forEach((m, k) => {
      if (String(m.grup || "").trim() === g) pos = k;
    });
    sisa.splice(pos + 1, 0, it);
    return sisa;
  },

  // Dropdown grup di popup form: pilih "+ Tambah grup baru…" -> muncul kolom
  // nama grup baru di bawahnya (disuntik, sama kayak preset ikon).
  pasangGrupPicker() {
    const sel = document.getElementById("uniInput_grup");
    if (!sel || !sel.closest) return;
    const wrap = sel.closest(".uni-form-group");
    if (!wrap) return;
    wrap.insertAdjacentHTML(
      "beforeend",
      "<div class=\"uni-hint\">Item di grup \"Super Admin\" cuma tampil buat super admin.</div>",
    );
    wrap.insertAdjacentHTML(
      "afterend",
      "<div class=\"uni-form-group\" id=\"uniGrupBaruWrap\" style=\"display:none\">" +
        "<label>Nama grup baru</label>" +
        "<input type=\"text\" id=\"uniInput_grupBaru\" class=\"uni-input\" placeholder=\"cth: Humas\" autocomplete=\"off\">" +
        "</div>",
    );
    const atur = () => {
      const el = document.getElementById("uniGrupBaruWrap");
      if (el) el.style.display = sel.value === "__baru__" ? "" : "none";
    };
    sel.addEventListener("change", atur);
    atur();
  },

  // Isi ulang daftar menu (tampil biasa / mode atur)
  renderMenu() {
    const nav = document.getElementById("osisSideNav");
    const atur = document.getElementById("osisSideAtur");
    if (atur && !OsisSidebar.editMode) {
      atur.style.display = OsisSidebar.bisaAtur() ? "" : "none";
    }
    OsisSidebar.tandaiKotor();
    OsisSidebar.perbaruiUndo();
    OsisSidebar.perbaruiJudul();
    OsisSidebar.perbaruiAngkatan();
    OsisSidebar.perbaruiUserDock();
    if (!nav) return;
    if (OsisSidebar.editMode) {
      if (!OsisSidebar.bisaAtur()) {
        OsisSidebar.editMode = false;
        OsisSidebar.draft = null;
        document.documentElement.classList.remove("osis-side-editing");
        document.body.classList.remove("osis-side-edit-wide");
        OsisSidebar.renderMenu();
        return;
      }
      OsisSidebar.renderPins([]);
      OsisSidebar.renderEditor(nav);
      return;
    }

    const cur = OsisSidebar.halamanAktif();
    const allItems = OsisSidebar.menuTampil();
    OsisSidebar.pastikanGrupAktifBuka(allItems);
    OsisSidebar.renderPins(allItems);

    if (!allItems.length) {
      nav.innerHTML = "<div class=\"side-hint\">Menu kosong.</div>";
      return;
    }

    const q = String(OsisSidebar.searchQuery || "").trim().toLowerCase();
    const items = q
      ? allItems.filter((m) => {
          const hay = (m.label + " " + (m.grup || "") + " " + m.href).toLowerCase();
          return hay.includes(q);
        })
      : allItems;

    if (!items.length) {
      nav.innerHTML =
        '<div class="side-search-empty"><i class="fa-solid fa-magnifying-glass"></i>Tidak ada menu yang cocok dengan "<b>' +
        OsisSidebar.esc(OsisSidebar.searchQuery.trim()) +
        '</b>".</div>';
      return;
    }

    const pinSet = new Set(OsisSidebar.getPinSlugs(allItems));
    const closedSet = q ? new Set() : OsisSidebar.getClosedGroups();

    const isAktif = (m) => {
      const slug = OsisSidebar.slugHref(m.href);
      return !!(slug && slug === cur);
    };

    const dashHtml = (m) => {
      const aktif = isAktif(m) ? " active" : "";
      return (
        '<a href="' +
        OsisSidebar.esc(m.href) +
        '" class="osis-side-dash' +
        aktif +
        '" data-tip="' +
        OsisSidebar.esc(m.label) +
        '"><span class="dic"><i class="' +
        OsisSidebar.esc(m.icon) +
        '"></i></span><span class="dt"><b>' +
        OsisSidebar.esc(m.label) +
        "</b></span></a>"
      );
    };

    const rowHtml = (m) => {
      const aktif = isAktif(m) ? " active" : "";
      const slug = OsisSidebar.slugHref(m.href);
      const pinned = !!(slug && pinSet.has(slug));
      const pinBtn =
        slug && slug !== "index"
          ? '<button type="button" class="side-pin-btn' +
            (pinned ? " pinned" : "") +
            '" data-pin="' +
            OsisSidebar.esc(slug) +
            '" title="' +
            (pinned ? "Lepas dari Favorit" : "Sematkan ke Favorit") +
            '" aria-label="' +
            (pinned ? "Lepas dari Favorit" : "Sematkan ke Favorit") +
            '"><i class="fa-solid fa-thumbtack"></i></button>'
          : "";
      return (
        '<div class="osis-side-row' +
        aktif +
        '"><a href="' +
        OsisSidebar.esc(m.href) +
        '" class="osis-sidebar-link' +
        aktif +
        '" data-tip="' +
        OsisSidebar.esc(m.label) +
        '"><span class="sic"><i class="' +
        OsisSidebar.esc(m.icon) +
        '"></i></span><span class="slbl">' +
        OsisSidebar.esc(m.label) +
        "</span></a>" +
        pinBtn +
        "</div>"
      );
    };

    // 1. Bagian atas: Dashboard (atau item tanpa grup di urutan awal).
    const topItems = [];
    for (let i = 0; i < items.length; i++) {
      if (String(items[i].grup || "").trim()) break;
      topItems.push(items[i]);
    }
    if (!q && !topItems.length) {
      const dash = items.find((m) => OsisSidebar.slugHref(m.href) === "index");
      if (dash) topItems.push(dash);
    }
    const topSet = new Set(topItems);
    const restItems = items.filter((m) => !topSet.has(m));

    // 2. Kelompokkan item berurutan ke dalam blok Collapsible Grup.
    const blocks = [];
    restItems.forEach((m) => {
      const g = String(m.grup || "").trim();
      const last = blocks[blocks.length - 1];
      if (last && last.grup === g) last.list.push(m);
      else blocks.push({ grup: g, list: [m] });
    });

    let html = topItems.map(dashHtml).join("");
    blocks.forEach((blk, idx) => {
      if (!blk.grup) {
        html += blk.list.map(rowHtml).join("");
        return;
      }
      const meta = OsisSidebar.grupMeta(blk.grup);
      const isClosed = closedSet.has(blk.grup.toLowerCase());
      const cls =
        "osis-side-group" +
        (idx === 0 ? " first" : "") +
        (isClosed ? " is-closed" : "");
      html +=
        '<section class="' +
        cls +
        '" data-grup="' +
        OsisSidebar.esc(blk.grup) +
        '">' +
        '<button type="button" class="osis-side-sec" data-grup="' +
        OsisSidebar.esc(blk.grup) +
        '" aria-expanded="' +
        (isClosed ? "false" : "true") +
        '" style="--sec-bg:' +
        meta.bg +
        ";--sec-fg:" +
        meta.fg +
        ";--sec-dark-bg:" +
        meta.darkBg +
        ";--sec-dark-fg:" +
        meta.darkFg +
        '">' +
        '<span class="sec-dot"><i class="' +
        meta.icon +
        '"></i></span>' +
        '<span class="sec-lbl">' +
        OsisSidebar.esc(blk.grup) +
        "</span>" +
        '<span class="sec-cnt">' +
        blk.list.length +
        "</span>" +
        '<i class="fa-solid fa-chevron-down sec-chev"></i>' +
        "</button>" +
        '<div class="osis-side-group-body"><div class="osis-side-group-inner">' +
        blk.list.map(rowHtml).join("") +
        "</div></div></section>";
    });

    if (OsisSidebar._scrollAwal == null) {
      try {
        OsisSidebar._scrollAwal =
          parseInt(sessionStorage.getItem(OsisSidebar.KUNCI_SCROLL) || "0", 10) || 0;
      } catch (e) {
        OsisSidebar._scrollAwal = 0;
      }
    }
    const bekas = q ? 0 : nav.scrollTop || OsisSidebar._scrollAwal || 0;
    if (!q) OsisSidebar._scrollAwal = 0;
    nav.innerHTML = html;
    if (bekas > 0) nav.scrollTop = bekas;
  },

  renderEditor(nav) {
    // Editor selalu melihat daftar penuh (termasuk item khusus super).
    const items = OsisSidebar.getMenu();
    const hitungGrup = {};
    items.forEach((m) => {
      const g = String(m.grup || "").trim();
      hitungGrup[g] = (hitungGrup[g] || 0) + 1;
    });
    // Baris polos: ikon + judul + sub (grup . href) + bintang populer + pensil + grip kanan.
    // Klik baris/pensil = buka form edit (popup); geser urutan tahan di kartu.
    let grupAkhir = null;
    const rows = items
      .map((m, i) => {
        const grup = String(m.grup || "").trim();
        let kepala = "";
        if (grup !== grupAkhir) {
          kepala =
            "<div class=\"side-edit-sec\" data-grup=\"" +
            OsisSidebar.esc(grup) +
            "\" onpointerdown=\"OsisSidebar.dragGrupMulai(event, this)\"><span>" +
            OsisSidebar.esc(grup || "Tanpa grup") +
            "</span>" +
            (grup
              ? "<button type=\"button\" class=\"side-sec-pen\" title=\"Ubah nama grup\" data-grup=\"" +
                OsisSidebar.esc(grup) +
                "\" onclick=\"OsisSidebar.renameGrup(this.dataset.grup)\"><i class=\"fa-solid fa-pen\"></i></button>"
              : "") +
            "<span class=\"cnt\">" +
            (hitungGrup[grup] || 0) +
            "</span>" +
            "<span class=\"side-grup-grip\" title=\"Tahan lalu geser buat pindahin grup\" onclick=\"event.stopPropagation()\" onpointerdown=\"OsisSidebar.dragGrupMulai(event, this)\"><i class=\"fa-solid fa-grip-vertical\"></i></span>" +
            "</div>";
          grupAkhir = grup;
        }
        return (
          kepala +
          "<div class=\"side-edit-row\" data-i=\"" +
          i +
          "\" onclick=\"OsisSidebar.mulaiEdit(" +
          i +
          ")\" onpointerdown=\"OsisSidebar.dragMulai(event," +
          i +
          ")\">" +
          "<span class=\"sic\"><i class=\"" +
          OsisSidebar.esc(m.icon) +
          "\"></i></span>" +
          "<span class=\"side-edit-teks\"><b>" +
          OsisSidebar.esc(m.label) +
          (m.super
            ? "<span class=\"side-chip-super\" title=\"Khusus super admin\"><i class=\"fa-solid fa-crown\"></i></span>"
            : "") +
          "</b><small>" +
          (grup ? OsisSidebar.esc(grup) + " &bull; " : "") +
          OsisSidebar.esc(m.href) +
          "</small></span>" +
          "<button type=\"button\" class=\"side-star" +
          (m.populer ? " on" : "") +
          "\" title=\"" +
          (m.populer ? "Hapus dari Menu Populer" : "Sematkan ke Menu Populer") +
          "\" onclick=\"event.stopPropagation(); OsisSidebar.togglePopuler(" +
          i +
          ")\" onpointerdown=\"event.stopPropagation()\"><i class=\"fa-solid fa-star\"></i></button>" +
          "<span class=\"side-edit-pen\" title=\"Edit menu\"><i class=\"fa-solid fa-pen\"></i></span>" +
          "<span class=\"side-grip\" title=\"Tahan lalu geser buat atur urutan\" onclick=\"event.stopPropagation()\" onpointerdown=\"OsisSidebar.dragMulai(event," +
          i +
          ")\"><i class=\"fa-solid fa-grip-vertical\"></i></span>" +
          "</div>"
        );
      })
      .join("");
    nav.innerHTML =
      "<div class=\"side-tools\">" +
      "<button type=\"button\" class=\"side-add-big\" onclick=\"OsisSidebar.bukaTambah()\"><i class=\"fa-solid fa-plus\"></i> Tambah Menu</button>" +
      "<button type=\"button\" class=\"side-info\" title=\"Cara pakai mode atur\" aria-label=\"Cara pakai mode atur\" onclick=\"OsisSidebar.infoAtur()\"><i class=\"fa-solid fa-circle-info\"></i></button>" +
      "</div>" +
      (rows || "<div class=\"side-hint\">Belum ada menu.</div>") +
      "<button type=\"button\" class=\"side-reset\" onclick=\"OsisSidebar.resetMenu()\"><i class=\"fa-solid fa-rotate-left\"></i> Kembalikan ke bawaan</button>";
  },

  // Ganti nama 1 grup sekaligus (item segrup ikut semua). Kosong = hapus pemisah.
  async renameGrup(namaLama) {
    const lama = String(namaLama || "").trim();
    if (!lama) return;
    let baru = null;
    try {
      if (typeof showPopup === "function") {
        baru = await showPopup(
          "Ganti nama untuk semua menu di grup \"" + lama + "\". Kosongin buat hapus pemisah.",
          "form",
          {
            title: "Ubah Nama Grup",
            fields: [
              {
                name: "grup",
                label: "Nama grup",
                type: "text",
                placeholder: "cth: Sekretaris",
                value: lama,
              },
            ],
          },
        );
      }
    } catch (e) {
      baru = null;
    }
    if (baru == null) return;
    const v = String(baru).trim();
    if (v === lama) return;
    const penuh = OsisSidebar.getMenu();
    penuh.forEach((m) => {
      if (String(m.grup || "").trim() === lama) {
        m.grup = v;
        m.super = v.toLowerCase() === "super admin";
      }
    });
    OsisSidebar.terapkanDraft(penuh);
  },

  // ---- drag & drop urutan: baris item & blok grup (tahan di mana aja) ----
  // Baris item: mouse = langsung (ambang 6px), sentuh = tahan dulu.
  dragMulai(ev, i) {
    if (!OsisSidebar.editMode) return;
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    const t = ev.target;
    if (t && t.closest && t.closest(".side-star")) return;
    const dariGrip = !!(t && t.closest && t.closest(".side-grip"));
    const dasar = {
      tipe: "item",
      idx: i,
      x0: ev.clientX,
      y0: ev.clientY,
      y: ev.clientY,
      drop: null,
      aktif: false,
    };
    if (ev.pointerType !== "mouse" && !dariGrip) {
      // Layar sentuh: tahan ~380ms biar scroll list tetep jalan.
      OsisSidebar.mulaiPointer(ev, ev.currentTarget, { ...dasar, tahan: true });
      return;
    }
    OsisSidebar.mulaiPointer(ev, ev.currentTarget, dasar);
  },

  // Kepala grup: tahan di mana aja (mouse = langsung, sentuh = tahan dulu).
  dragGrupMulai(ev, el) {
    if (!OsisSidebar.editMode) return;
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    const kepala = el && el.closest ? el.closest(".side-edit-sec") : null;
    if (!kepala) return;
    const t = ev.target;
    if (t && t.closest && t.closest(".side-sec-pen")) return; // pensil ubah nama
    const nav = document.getElementById("osisSideNav");
    const headers = nav ? [...nav.querySelectorAll(".side-edit-sec")] : [];
    const hdr = headers.indexOf(kepala);
    if (hdr < 0) return;
    const dariGrip = !!(t && t.closest && t.closest(".side-grup-grip"));
    const dasar = {
      tipe: "grup",
      grup: String(kepala.dataset.grup || "").trim(),
      hdr,
      el: kepala,
      x0: ev.clientX,
      y0: ev.clientY,
      y: ev.clientY,
      drop: hdr,
      aktif: false,
    };
    if (ev.pointerType !== "mouse" && !dariGrip) {
      OsisSidebar.mulaiPointer(ev, kepala, { ...dasar, tahan: true });
      return;
    }
    OsisSidebar.mulaiPointer(ev, el, dasar);
  },

  // Catatan pointer bareng buat dua mode (item & grup).
  // Sengaja TANPA preventDefault: sentuh di kartu harus bisa jadi scroll,
  // dan klik baris (buat buka popup) tetep jalan. Anti-seleksi lewat CSS.
  mulaiPointer(ev, el, state) {
    ev.stopPropagation();
    try {
      el.setPointerCapture(ev.pointerId);
    } catch (e) {}
    OsisSidebar._dragToken++;
    state.token = OsisSidebar._dragToken;
    OsisSidebar.drag = state;
    // Sentuh di badan kartu: tunggu tahan ~380ms (gerakan = scroll, batal).
    if (state.tahan) {
      clearTimeout(OsisSidebar._timerTahan);
      OsisSidebar._timerTahan = setTimeout(() => {
        OsisSidebar._timerTahan = null;
        const d = OsisSidebar.drag;
        if (!d || d.token !== state.token || d.aktif) return;
        OsisSidebar.aktifkanDrag();
      }, 380);
    }
    const gerak = (e) => OsisSidebar.dragGerak(e);
    const lepas = () => {
      document.removeEventListener("pointermove", gerak);
      document.removeEventListener("pointerup", lepas);
      document.removeEventListener("pointercancel", lepas);
      OsisSidebar.dragLepas();
    };
    document.addEventListener("pointermove", gerak);
    document.addEventListener("pointerup", lepas);
    document.addEventListener("pointercancel", lepas);
  },

  dragGerak(e) {
    const d = OsisSidebar.drag;
    if (!d) return;
    d.y = e.clientY;
    if (d.aktif) {
      // Bayangan ikut jari/kursor (pola sama kayak wawancara).
      if (d.hantu) d.hantu.style.top = e.clientY - 24 + "px";
      return;
    }
    if (d.tahan) {
      // Tahan-di-kartu: gerakan > 10px = niat scroll, bukan drag → batalin.
      const jauh = Math.max(
        Math.abs(e.clientX - (d.x0 == null ? e.clientX : d.x0)),
        Math.abs(e.clientY - d.y0),
      );
      if (jauh > 10) OsisSidebar.batalTahan();
      return;
    }
    if (Math.abs(e.clientY - d.y0) < 6) return; // baru nempel, belum geser
    OsisSidebar.aktifkanDrag();
  },

  // Batalin calon drag (ternyata cuma scroll / bukan drag).
  batalTahan() {
    clearTimeout(OsisSidebar._timerTahan);
    OsisSidebar._timerTahan = null;
    OsisSidebar.drag = null;
  },

  // Drag beneran mulai: bikin hantu + pudarin sumbernya.
  aktifkanDrag() {
    const d = OsisSidebar.drag;
    if (!d || d.aktif) return;
    d.aktif = true;
    document.body.style.userSelect = "none";
    OsisSidebar.blokirGulir(true); // jangan biarin layar ikut scroll
    const nav = document.getElementById("osisSideNav");
    // Yang diangkat: baris (item) atau kepala grup (grup).
    const sumbu =
      d.tipe === "grup"
        ? d.el || null
        : nav
          ? nav.querySelectorAll(".side-edit-row")[d.idx] || null
          : null;
    if (sumbu) {
      // Klon elemen buat hantu (fix di viewport, ikut naik-turun).
      try {
        const r = sumbu.getBoundingClientRect();
        const h = sumbu.cloneNode(true);
        h.classList.add("side-hantu");
        h.style.cssText =
          "position:fixed;z-index:999;pointer-events:none;opacity:.92;margin:0;" +
          "left:" + r.left + "px;width:" + r.width + "px;" +
          "top:" + (d.y - 24) + "px;";
        document.body.appendChild(h);
        d.hantu = h;
      } catch (err) {}
      sumbu.classList.add("side-drag");
      // Grup: baris-baris segrup ikut dipudarin.
      if (d.tipe === "grup") {
        let x = sumbu.nextElementSibling;
        while (x && !x.classList.contains("side-edit-sec")) {
          if (x.classList.contains("side-edit-row")) x.classList.add("side-drag");
          x = x.nextElementSibling;
        }
      }
    }
    OsisSidebar.dragLoop(d.token);
  },

  // Selama drag sentuh jalan, tahan scroll layar (touchmove non-passive).
  blokirGulir(aktif) {
    if (aktif) {
      if (!OsisSidebar._blokGulir) {
        OsisSidebar._blokGulir = (e) => {
          if (OsisSidebar.drag && OsisSidebar.drag.aktif) e.preventDefault();
        };
        document.addEventListener("touchmove", OsisSidebar._blokGulir, {
          passive: false,
        });
      }
    } else if (OsisSidebar._blokGulir) {
      document.removeEventListener("touchmove", OsisSidebar._blokGulir);
      OsisSidebar._blokGulir = null;
    }
  },

  dragLoop(token) {
    const d = OsisSidebar.drag;
    if (!d || !d.aktif || d.token !== token) return;
    const nav = document.getElementById("osisSideNav");
    if (nav) {
      // Auto-scroll saat jari/kursor nyentuh tepi list.
      const r = nav.getBoundingClientRect();
      const zona = 56;
      if (d.y < r.top + zona)
        nav.scrollTop -= Math.max(5, (r.top + zona - d.y) / 3);
      else if (d.y > r.bottom - zona)
        nav.scrollTop += Math.max(5, (d.y - (r.bottom - zona)) / 3);
      OsisSidebar.dragTandai(nav);
    }
    requestAnimationFrame(() => OsisSidebar.dragLoop(token));
  },

  dragTandai(nav) {
    const d = OsisSidebar.drag;
    if (!d) return;
    nav
      .querySelectorAll(".side-edit-sec, .side-edit-row")
      .forEach((el) =>
        el.classList.remove("side-drop-atas", "side-drop-bawah"),
      );
    if (d.tipe === "grup") {
      // Grup: garis di atas kepala grup tujuan (paling bawah = bawah list).
      const headers = [...nav.querySelectorAll(".side-edit-sec")];
      if (!headers.length) return;
      let j = headers.length;
      for (let k = 0; k < headers.length; k++) {
        const r = headers[k].getBoundingClientRect();
        if (d.y < r.top + r.height / 2) {
          j = k;
          break;
        }
      }
      d.drop = j;
      if (j < headers.length) headers[j].classList.add("side-drop-atas");
      else {
        const rows = [...nav.querySelectorAll(".side-edit-row")];
        if (rows.length) rows[rows.length - 1].classList.add("side-drop-bawah");
      }
      return;
    }
    // Item: titik drop = antar elemen visual (kepala grup + baris). Baris yang
    // lagi diangkat di-skip, jadi garisnya persis di posisi akhirnya nanti.
    const rows = [...nav.querySelectorAll(".side-edit-row")];
    const srow = rows[d.idx] || null;
    const els = [
      ...nav.querySelectorAll(".side-edit-sec, .side-edit-row"),
    ].filter((el) => el !== srow);
    if (!els.length) return;
    let k = els.length;
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      if (d.y < r.top + r.height / 2) {
        k = i;
        break;
      }
    }
    d.drop = k;
    if (k < els.length) els[k].classList.add("side-drop-atas");
    else els[els.length - 1].classList.add("side-drop-bawah");
  },

  dragLepas() {
    const d = OsisSidebar.drag;
    OsisSidebar.drag = null;
    clearTimeout(OsisSidebar._timerTahan);
    OsisSidebar._timerTahan = null;
    OsisSidebar.blokirGulir(false);
    document.body.style.userSelect = "";
    if (d && d.hantu && d.hantu.parentNode) d.hantu.parentNode.removeChild(d.hantu);
    const nav = document.getElementById("osisSideNav");
    if (nav)
      nav
        .querySelectorAll(".side-edit-sec, .side-edit-row")
        .forEach((el) =>
          el.classList.remove("side-drag", "side-drop-atas", "side-drop-bawah"),
        );
    if (!d || !d.aktif) return; // cuma nyentuh grip, bukan geser
    OsisSidebar._baruDrag = Date.now(); // klik sisa drag jangan buka popup
    if (d.tipe === "grup") return OsisSidebar.dragLepasGrup(d);
    if (!nav || d.drop == null) return;
    const items = OsisSidebar.getMenu();
    if (!items[d.idx]) return;
    // Titik drop ala visual: d.drop = slot antar elemen (baris sumber di-skip).
    // Posisi + grup item = persis kayak posisi garis penanda di dragTandai.
    const rows = [...nav.querySelectorAll(".side-edit-row")];
    const srow = rows[d.idx] || null;
    const els = [
      ...nav.querySelectorAll(".side-edit-sec, .side-edit-row"),
    ].filter((el) => el !== srow);
    const k = Math.max(0, Math.min(d.drop, els.length));
    const grp = (x) => String((x && x.grup) || "").trim();
    const grupEl = (el) => {
      if (!el) return null;
      if (el.classList.contains("side-edit-sec"))
        return String(el.dataset.grup || "").trim();
      const r = Number(el.dataset.i);
      return Number.isInteger(r) && items[r] ? grp(items[r]) : null;
    };
    const item = items[d.idx];
    // Grup ngikut elemen persis di atas garis (kepala grup / baris); kalau
    // garis di paling atas, ikut elemen bawahnya.
    const gBaru =
      grupEl(k > 0 ? els[k - 1] : null) ??
      grupEl(els[k] || els[0]) ??
      grp(item);
    let p = 0;
    for (let i = 0; i < k; i++)
      if (els[i].classList.contains("side-edit-row")) p++;
    if (p === d.idx) return; // posisi gak berubah
    items.splice(d.idx, 1);
    items.splice(p, 0, item);
    item.grup = gBaru;
    // Status super otomatis dari grup (sumber tunggal = nama grup).
    item.super = gBaru.toLowerCase() === "super admin";
    OsisSidebar.terapkanDraft(items);
  },

  // Lepas drag grup: blok grup dipindah sebelum grup di index drop.
  dragLepasGrup(d) {
    const penuh = OsisSidebar.getMenu();
    // Daftar grup sesuai urutan sekarang.
    const nama = [];
    penuh.forEach((m) => {
      const g = String(m.grup || "").trim();
      if (!nama.includes(g)) nama.push(g);
    });
    const posAsal = nama.indexOf(d.grup);
    if (posAsal < 0) return;
    const j = d.drop == null ? posAsal : d.drop;
    const p = j > posAsal ? j - 1 : j;
    if (p === posAsal) return; // posisi grup gak berubah
    const urutan = nama.slice();
    urutan.splice(posAsal, 1);
    urutan.splice(p, 0, d.grup);
    // Susun ulang item: ikut urutan grup baru, item tiap grup tetap urut.
    const hasil = [];
    urutan.forEach((g) => {
      penuh.forEach((m) => {
        if (String(m.grup || "").trim() === g) hasil.push(m);
      });
    });
    OsisSidebar.terapkanDraft(hasil);
  },

  terapkanMode() {
    const desktop = window.innerWidth >= 900;
    document.documentElement.classList.toggle(
      "osis-side-rail",
      desktop && OsisSidebar.isCollapsed(),
    );
    document.body.classList.toggle("osis-side-static", desktop);
    if (desktop) {
      document.getElementById("osisSidebar")?.classList.remove("open");
      document.getElementById("osisSidebarBg")?.classList.remove("open");
      if (
        !document.querySelector(
          ".kal-modal.open, .agenda-form.open, .notulensi-form.open, .proker-form.open, .dokumen-form.open, .task-form.open, .kas-form.open, .evaluasi-form.open, .angg-popup.open",
        )
      ) {
        document.body.style.overflow = "";
      }
    } else {
      OsisSidebar.sembunyiTip();
    }
  },
};

window.OsisSidebar = OsisSidebar;

// =========================================================================
// OSIS SMART FAB + SPEED-DIAL
// Memindahkan tombol aksi di .osis-hero menjadi tombol melayang kanan bawah:
// - 1 tombol aktif  -> klik langsung jalan (pill + teks di desktop, bulat di HP)
// - >1 tombol aktif -> klik mekar Speed-Dial ke atas (aksi utama paling bawah)
// - 0 tombol aktif / hero sedang disembunyikan -> FAB otomatis hilang
// =========================================================================
const OsisFab = {
  WRAP_SEL:
    ".osis-hero :is(.osis-hero-acts, .abs-hero-actions, .ap-hero-actions, .angg-hero-acts, .info-hero-acts, .kal-hero-acts, .kas-hero-actions, .prof-hero-acts, .tb-hero-actions, .uk-hero-acts, .ww-status-btns, .hw-hero-act)",
  _terpasang: false,
  _raf: 0,
  terbuka: false,
  lastSig: "",
  closedIco: "fa-solid fa-plus",
  closedLbl: "Aksi Cepat",
  items: [],
  elFab: null,
  elBg: null,
  elMain: null,
  elMenu: null,

  escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  },

  cleanIcon(cls) {
    const s = String(cls || "").trim();
    return /^[a-zA-Z0-9\s_-]+$/.test(s) && s ? s : "fa-solid fa-bolt";
  },

  pasang() {
    if (OsisFab._terpasang || !document.body) return;
    OsisFab._terpasang = true;

    const bg = document.createElement("div");
    bg.id = "osisFabBg";
    bg.className = "osis-fab-bg";
    bg.addEventListener("click", () => OsisFab.tutup());

    const fab = document.createElement("div");
    fab.id = "osisFab";
    fab.className = "osis-fab";
    fab.hidden = true;
    fab.innerHTML =
      '<div class="osis-fab-menu" id="osisFabMenu" role="menu"></div>' +
      '<button type="button" class="osis-fab-main" id="osisFabMain"></button>';

    document.body.appendChild(bg);
    document.body.appendChild(fab);

    OsisFab.elBg = bg;
    OsisFab.elFab = fab;
    OsisFab.elMenu = fab.querySelector("#osisFabMenu");
    OsisFab.elMain = fab.querySelector("#osisFabMain");

    OsisFab.elMain.addEventListener("click", () => {
      if (!OsisFab.items.length) return;
      if (OsisFab.items.length === 1) {
        OsisFab.items[0].el?.click();
        return;
      }
      if (OsisFab.terbuka) OsisFab.tutup();
      else OsisFab.buka();
    });

    OsisFab.elMenu.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-fab-idx]");
      if (!btn) return;
      const idx = Number(btn.getAttribute("data-fab-idx"));
      const target = OsisFab.items[idx]?.el;
      OsisFab.tutup();
      if (target) target.click();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && OsisFab.terbuka) OsisFab.tutup();
    });

    const obs = new MutationObserver((muts) => {
      for (let i = 0; i < muts.length; i++) {
        const m = muts[i];
        const t = m.target;
        if (!t || t === bg || fab.contains(t)) continue;
        if (t === document.body && (m.attributeName === "class" || m.attributeName === "style")) continue;
        if (t.nodeType === 1 && t.closest && t.closest(".osis-sheet, .osis-sidebar, #uniOverlay, #toast-container")) continue;
        if (m.type === "attributes" && t.nodeType === 1) {
          const inHero = t.closest && t.closest(".osis-hero");
          const wrapsHero = !inHero && t.querySelector && t.querySelector(".osis-hero");
          if (!inHero && !wrapsHero) continue;
        }
        OsisFab.jadwalkan();
        break;
      }
    });
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["style", "class", "hidden", "disabled"],
    });

    window.addEventListener("load", () => OsisFab.jadwalkan(), { once: true });
    OsisFab.sinkron();
  },

  jadwalkan() {
    if (OsisFab._raf) return;
    OsisFab._raf = requestAnimationFrame(() => {
      OsisFab._raf = 0;
      OsisFab.sinkron();
    });
  },

  buka() {
    if (!OsisFab.elFab || OsisFab.items.length <= 1) return;
    OsisFab.terbuka = true;
    OsisFab.elFab.classList.add("open");
    OsisFab.elBg?.classList.add("open");
    OsisFab.elMain?.setAttribute("aria-expanded", "true");
    OsisFab.perbaruiMainMulti();
  },

  tutup() {
    if (!OsisFab.terbuka) return;
    OsisFab.terbuka = false;
    OsisFab.elFab?.classList.remove("open");
    OsisFab.elBg?.classList.remove("open");
    if (OsisFab.items.length > 1) {
      OsisFab.elMain?.setAttribute("aria-expanded", "false");
      OsisFab.perbaruiMainMulti();
    }
  },

  perbaruiMainMulti() {
    const m = OsisFab.elMain;
    if (!m) return;
    const ico = OsisFab.terbuka ? "fa-solid fa-xmark" : OsisFab.closedIco;
    const lbl = OsisFab.terbuka ? "Tutup" : OsisFab.closedLbl;
    m.title = lbl;
    m.setAttribute("aria-label", lbl);
    m.innerHTML =
      `<span class="osis-fab-ico"><i class="${OsisFab.cleanIcon(ico)}"></i></span>` +
      `<span class="osis-fab-lbl">${OsisFab.escHtml(lbl)}</span>` +
      `<span class="osis-fab-cnt">${OsisFab.items.length}</span>`;
  },

  ambilAksiAktif() {
    const hasil = [];
    const wraps = document.querySelectorAll(OsisFab.WRAP_SEL);
    wraps.forEach((wrap) => {
      if (wrap.hidden || wrap.style.display === "none") return;
      let p = wrap.parentElement;
      while (p && p !== document.body) {
        if (p.hidden || p.style.display === "none") return;
        if (
          !p.classList.contains("osis-hero-foot") &&
          window.getComputedStyle(p).display === "none"
        ) {
          return;
        }
        p = p.parentElement;
      }
      wrap.querySelectorAll(":scope > button, :scope > a").forEach((el) => {
        if (el.hidden || el.disabled || el.style.display === "none") return;
        if (window.getComputedStyle(el).display === "none") return;
        const icon = OsisFab.cleanIcon(el.querySelector("i")?.className);
        const rawTxt = String(el.textContent || "")
          .replace(/\s+/g, " ")
          .trim();
        const label =
          rawTxt ||
          el.getAttribute("title") ||
          el.getAttribute("aria-label") ||
          "Aksi";
        const primary = el.classList.contains("btn-red");
        hasil.push({ el, icon, label, primary });
      });
    });
    // Pastikan aksi utama (.btn-red) di urutan pertama (paling dekat ke jempol)
    hasil.sort((a, b) => Number(b.primary) - Number(a.primary));
    return hasil;
  },

  sinkron() {
    OsisSplitScroll.sinkronMode();
    const fab = OsisFab.elFab;
    if (!fab) return;
    const items = OsisFab.ambilAksiAktif();
    OsisFab.items = items;

    if (!items.length) {
      OsisFab.tutup();
      fab.hidden = true;
      document.body.classList.remove("has-osis-fab");
      OsisFab.lastSig = "";
      return;
    }

    fab.hidden = false;
    document.body.classList.add("has-osis-fab");

    const sig = items
      .map((it) => `${it.icon}|${it.label}|${it.primary ? 1 : 0}`)
      .join(";;");
    if (sig === OsisFab.lastSig) return;
    OsisFab.lastSig = sig;

    if (items.length === 1) {
      OsisFab.tutup();
      const it = items[0];
      OsisFab.elMenu.innerHTML = "";
      OsisFab.elMain.removeAttribute("aria-expanded");
      OsisFab.elMain.title = it.label;
      OsisFab.elMain.setAttribute("aria-label", it.label);
      OsisFab.elMain.innerHTML =
        `<span class="osis-fab-ico"><i class="${it.icon}"></i></span>` +
        `<span class="osis-fab-lbl">${OsisFab.escHtml(it.label)}</span>`;
      return;
    }

    const adaPrimary = items.some((x) => x.primary);
    OsisFab.closedIco = adaPrimary ? "fa-solid fa-plus" : items[0].icon;
    OsisFab.closedLbl = "Aksi Cepat";
    OsisFab.elMain.setAttribute(
      "aria-expanded",
      OsisFab.terbuka ? "true" : "false",
    );
    OsisFab.perbaruiMainMulti();

    OsisFab.elMenu.innerHTML = items
      .map(
        (it, idx) =>
          `<button type="button" class="osis-fab-item${it.primary ? " is-primary" : ""}" role="menuitem" data-fab-idx="${idx}">` +
          `<span class="osis-fab-item-ico"><i class="${it.icon}"></i></span>` +
          `<span class="osis-fab-item-txt">${OsisFab.escHtml(it.label)}</span>` +
          `</button>`,
      )
      .join("");
  },
};

window.OsisFab = OsisFab;

/* =========================================================================
   SPLIT SCROLL DESKTOP (>= 960px):
   1. Saat .osis-hero masih terlihat, scroll turun menaikkan hero sampai ngumpet
      di balik .top-nav dulu supaya workspace terbuka 1 layar penuh.
   2. Begitu hero ngumpet, scroll dikunci per section (kursor di kiri = kiri saja,
      kursor di kanan = kanan saja).
   3. Saat section di bawah kursor mentok paling atas & lanjut scroll ke atas,
      .osis-hero turun nongol kembali.
   ========================================================================= */
const OsisSplitScroll = {
  COLS_SEL:
    ".osis-cols, .agenda-cols, .dokumen-cols, .absensi-cols, .ap-cols, " +
    ".angg-cols, .keuangan-cols, .tabungan-cols, .uk-cols, .info-cols, " +
    ".kal-cols, .prof-cols, .logs-cols, .notif-cols, .program-cols, " +
    ".akses-cols, .notulensi-cols, .poster-cols, .tes-cols, .ww-cols, .hw-cols",
  PANE_SEL:
    ".osis-main, .osis-side, .agenda-main, .agenda-side, .dokumen-main, .dokumen-side, " +
    ".absensi-main, .absensi-side, .ap-main, .ap-side, .angg-main, .angg-side, " +
    ".keuangan-main, .keuangan-side, .tabungan-main, .tabungan-side, .uk-main, .uk-side, " +
    ".info-main, .info-side, .kal-board, .kal-side, .prof-main, .prof-side, " +
    ".logs-main, .logs-side, .notif-main, .notif-side, .program-main, .program-side, " +
    ".akses-main, .akses-side, .notulensi-main, .notulensi-side, .poster-main, .poster-side, " +
    ".tes-main, .tes-side, .ww-main, .ww-side, .hw-main, .hw-side",
  terpasang: false,
  _raf: 0,
  _lastTs: 0,
  _targetWinY: 0,
  _carryPane: null,
  _carryLeft: 0,

  cariColsAktif() {
    if (window.innerWidth < 960) return null;
    if (document.getElementById("infoPageWrap")?.classList.contains("is-single")) {
      return null;
    }
    const list = document.querySelectorAll(OsisSplitScroll.COLS_SEL);
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      if (el.classList.contains("notulensi-view")) continue;
      if (el.offsetParent === null) continue;
      return el;
    }
    return null;
  },

  sinkronMode() {
    if (!document.body) return;
    const aktif = !!OsisSplitScroll.cariColsAktif();
    document.body.classList.toggle("osis-split-active", aktif);
    if (!aktif) OsisSplitScroll.hentiAnim();
  },

  hentiAnim() {
    if (OsisSplitScroll._raf) {
      cancelAnimationFrame(OsisSplitScroll._raf);
      OsisSplitScroll._raf = 0;
    }
    OsisSplitScroll._lastTs = 0;
    OsisSplitScroll._carryPane = null;
    OsisSplitScroll._carryLeft = 0;
  },

  gerakHalus(targetWinY, pane, sisaPane) {
    OsisSplitScroll._targetWinY = targetWinY;
    if (pane && sisaPane > 0.5) {
      if (OsisSplitScroll._carryPane === pane) {
        OsisSplitScroll._carryLeft += sisaPane;
      } else {
        OsisSplitScroll._carryPane = pane;
        OsisSplitScroll._carryLeft = sisaPane;
      }
    }
    if (OsisSplitScroll._raf) return;
    OsisSplitScroll._lastTs = performance.now();
    const step = (ts) => {
      const dt = Math.min(48, Math.max(4, ts - OsisSplitScroll._lastTs));
      OsisSplitScroll._lastTs = ts;
      const k = 1 - Math.pow(1 - 0.3, dt / 16.67);

      const curY = window.scrollY || document.documentElement.scrollTop || 0;
      const diffY = OsisSplitScroll._targetWinY - curY;
      let masihJalan = false;

      if (Math.abs(diffY) > 0.6) {
        window.scrollTo({ top: curY + diffY * k, behavior: "instant" });
        masihJalan = true;
      } else if (Math.abs(diffY) > 0.05) {
        window.scrollTo({ top: OsisSplitScroll._targetWinY, behavior: "instant" });
      }

      const cp = OsisSplitScroll._carryPane;
      if (cp && OsisSplitScroll._carryLeft > 0.6) {
        const ambil = OsisSplitScroll._carryLeft * k;
        cp.scrollTop += ambil;
        OsisSplitScroll._carryLeft -= ambil;
        masihJalan = true;
      } else if (cp && OsisSplitScroll._carryLeft > 0) {
        cp.scrollTop += OsisSplitScroll._carryLeft;
        OsisSplitScroll._carryLeft = 0;
        OsisSplitScroll._carryPane = null;
      }

      if (masihJalan) {
        OsisSplitScroll._raf = requestAnimationFrame(step);
      } else {
        OsisSplitScroll.hentiAnim();
      }
    };
    OsisSplitScroll._raf = requestAnimationFrame(step);
  },

  adaNestedScrollable(tgt, pane, dy) {
    let cur = tgt;
    while (cur && cur !== pane) {
      const sh = cur.scrollHeight;
      const ch = cur.clientHeight;
      if (sh > ch + 1) {
        const oy =
          cur.tagName === "TEXTAREA" || cur.classList.contains("dd-opts")
            ? "auto"
            : window.getComputedStyle(cur).overflowY;
        if (oy === "auto" || oy === "scroll") {
          if ((dy < 0 && cur.scrollTop > 0) || (dy > 0 && cur.scrollTop + ch < sh - 1)) {
            return true;
          }
        }
      }
      cur = cur.parentElement;
    }
    return false;
  },

  onWheel(e) {
    if (window.innerWidth < 960 || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
    let dy = e.deltaY;
    if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
    const isTrackpad = e.deltaMode === 0 && Math.abs(dy) < 50;
    if (e.deltaMode === 1) dy *= 36;
    else if (e.deltaMode === 2) dy *= window.innerHeight;

    const tgt = e.target;
    if (!(tgt instanceof Element)) return;
    if (tgt.closest(".osis-sidebar, .osis-sheet, .uni-overlay, .popup-overlay, [role='dialog'], .modal-bg")) {
      return;
    }

    const cols = OsisSplitScroll.cariColsAktif();
    if (!cols) return;
    const pane = tgt.closest(OsisSplitScroll.PANE_SEL);
    if (!pane || !cols.contains(pane)) return;
    if (OsisSplitScroll.adaNestedScrollable(tgt, pane, dy)) return;

    const docEl = document.documentElement;
    const winY = window.scrollY || docEl.scrollTop || 0;
    const maxWinY = Math.max(0, docEl.scrollHeight - window.innerHeight);
    const nav = document.querySelector("header.top-nav");
    const navH = nav ? nav.getBoundingClientRect().height : 76.4;
    const colsDocTop = winY + cols.getBoundingClientRect().top;
    const dockY = Math.max(0, Math.min(colsDocTop - (navH + 14), maxWinY));
    const effWinY = OsisSplitScroll._raf ? OsisSplitScroll._targetWinY : winY;
    const paneBisaScroll = pane.scrollHeight > pane.clientHeight + 1;

    if (dy > 0) {
      if (effWinY < dockY - 1) {
        e.preventDefault();
        const pakaiWin = Math.min(dy, dockY - effWinY);
        const sisaPane = dy - pakaiWin;
        if (isTrackpad) {
          OsisSplitScroll.hentiAnim();
          window.scrollTo({ top: Math.min(dockY, winY + pakaiWin), behavior: "instant" });
          if (sisaPane > 0.5 && paneBisaScroll) pane.scrollTop += sisaPane;
        } else {
          OsisSplitScroll.gerakHalus(
            Math.min(dockY, effWinY + pakaiWin),
            paneBisaScroll ? pane : null,
            sisaPane,
          );
        }
        return;
      }
      if (OsisSplitScroll._raf && OsisSplitScroll._targetWinY >= dockY - 1) {
        OsisSplitScroll.hentiAnim();
        if (Math.abs(winY - dockY) > 0.5) {
          window.scrollTo({ top: dockY, behavior: "instant" });
        }
      }
      if (!paneBisaScroll) e.preventDefault();
      return;
    }

    // dy < 0 (scroll ke atas)
    if (pane.scrollTop > 0.5 && !(OsisSplitScroll._raf && OsisSplitScroll._targetWinY < winY)) {
      return;
    }
    if (effWinY > 0.5) {
      e.preventDefault();
      const targetBaru = Math.max(0, effWinY + dy);
      if (isTrackpad) {
        OsisSplitScroll.hentiAnim();
        window.scrollTo({ top: Math.max(0, winY + dy), behavior: "instant" });
      } else {
        OsisSplitScroll.gerakHalus(targetBaru, null, 0);
      }
    }
  },

  pasang() {
    if (OsisSplitScroll.terpasang || !document.body) return;
    if (document.body.getAttribute("data-mode") === "publik") return;
    OsisSplitScroll.terpasang = true;
    OsisSplitScroll.sinkronMode();
    window.addEventListener("wheel", OsisSplitScroll.onWheel, { passive: false });
    window.addEventListener("resize", () => OsisSplitScroll.sinkronMode(), { passive: true });
  },
};

window.OsisSplitScroll = OsisSplitScroll;

document.addEventListener("DOMContentLoaded", () => {
  OsisSidebar.pasang();
  OsisSidebar.sinkronAsync();
  OsisFab.pasang();
  OsisSplitScroll.pasang();
});
if (document.readyState !== "loading") {
  OsisSidebar.pasang();
  OsisSidebar.sinkronAsync();
  OsisFab.pasang();
  OsisSplitScroll.pasang();
}