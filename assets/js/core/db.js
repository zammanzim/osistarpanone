// =========================================================================
// DATA LAYER - SEMUA AKSES SUPABASE LEWAT FILE INI
// Urutan include: 1) CDN supabase-js  2) config.js  3) db.js
// =========================================================================

// Fetch wrapper: kalau offline (navigator.onLine false) langsung reject,
// dan timeout 6 detik biar request yang menggantung gak bikin spinner
// loading selamanya. Modul UI sudah punya catch -> tampil fallback.
function fetchDenganTimeout(input, init) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.reject(new Error("Offline — data live tidak tersedia."));
  }
  const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch {} }, 6000) : null;
  const opts = Object.assign({}, init || {});
  if (ctrl) opts.signal = ctrl.signal;
  const p = (typeof fetch === "function") ? fetch(input, opts) : Promise.reject(new Error("fetch tidak tersedia"));
  return p.finally(() => { if (timer) clearTimeout(timer); });
}

const supa = (() => {
  try {
    return supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { fetch: fetchDenganTimeout },
    });
  } catch (e) {
    // CDN gagal dimuat (offline sebelum sempat cache) — JANGAN matikan file ini.
    // Cache/DeviceId/getter lokal tetap jalan; semua akses network lempar error
    // ramah yang ditangkap UI (adapterOffline di bawah) jadi daftar cache tetap tampil.
    console.warn("Supabase CDN belum termuat, mode baca-cache.", e);
    const t = new Error("Offline — data live tidak tersedia.");
    return new Proxy(
      {},
      {
        get() {
          throw t;
        },
      },
    );
  }
})();

// Normalisasi error RPC tulis: penolakan hak akses jadi pesan yang ramah.
// Dipakai semua wrapper di bawah (cekOk = hasil "OK", cekId = hasil id baru).
function cekOk(data) {
  if (data === "OK") return;
  throw new Error(data === "ERR_NO_AUTH" ? "Kamu tidak punya kendali atas halaman ini." : data);
}
function cekId(data) {
  if (data && Number(data) > 0) return data;
  if (Number(data) === -1) throw new Error("Kamu tidak punya kendali atas halaman ini.");
  throw new Error("Gagal simpan (" + data + ")");
}

// Nama pengupload untuk kolom snapshot `pengunggah` (semua modul konten).
// Catatan: trigger DB `isi_pengunggah` otomatis mengisi dari osis_users.nama
// saat insert bila kolom dikosongkan, jadi helper ini opsional / eksplisit.
function namaPengunggah() {
  try {
    const u = typeof OsisAuth !== "undefined" && OsisAuth.getUser ? OsisAuth.getUser() : null;
    if (!u) return "";
    if (typeof OsisAuth.displayName === "function") {
      const n = String(OsisAuth.displayName(u) || "").trim();
      if (n) return n.slice(0, 80);
    }
    return String(u.nama || u.username || "").trim().slice(0, 80);
  } catch { return ""; }
}

// Bangun URL publik media. DB menyimpan path relatif (mis. gallery/abc.jpg)
// yang identik di R2 dan di bucket Supabase lama — cukup ganti base URL.
// File lama dibulk-pindah ke R2 dengan key yang sama, jadi tanpa migrasi DB.
function getFoto(pathFoto) {
  if (!pathFoto) return "";
  if (pathFoto.startsWith("http")) return pathFoto;
  const bersih = String(pathFoto).replace(/^\/+/, "");
  if (typeof R2_ENABLED !== "undefined" && R2_ENABLED && typeof R2_PUBLIC_BASE === "string" && R2_PUBLIC_BASE.startsWith("http")) {
    return `${R2_PUBLIC_BASE.replace(/\/$/, "")}/${bersih}`;
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${bersih}`;
}

// ============ MEDIA: foto vs video ============
// Path thumb pendamping: gallery/abc.jpg -> gallery/abc-thumb.jpg.
// Lolos validasiPath Worker (cek folder pertama saja).
function pathThumb(path) {
  const key = String(path || "").replace(/^\/+/, "");
  const i = key.lastIndexOf(".");
  if (isVideoPath(key)) {
    return (i < 0 ? key : key.slice(0, i)) + "-thumb.jpg";
  }
  if (i < 0) return key + "-thumb";
  return key.slice(0, i) + "-thumb" + key.slice(i);
}

// URL publik thumb. URL http (eksternal) dikembalikan apa adanya
// (thumb tidak bisa ditebak), path kosong -> "".
function getThumb(pathFoto) {
  if (!pathFoto) return "";
  if (String(pathFoto).startsWith("http")) return getFoto(pathFoto);
  return getFoto(pathThumb(pathFoto));
}
// Dipakai Galeri, Arsip, Kegiatan, Prestasi: grid tampilkan thumbnail
// video (frame pertama, tanpa autoplay) + tombol play; popup baru play.
function isVideoPath(path) {
  return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(String(path || ""));
}
function isVideoFile(file) {
  return !!(file && file.type && String(file.type).startsWith("video/"));
}
// Ekstensi video yang diizinkan Worker (lihat CONTENT_BOLEH di worker).
function isVideoOk(file) {
  if (!isVideoFile(file)) return false;
  const ext = ((file.name || "").split(".").pop() || "").toLowerCase();
  return ["mp4", "webm", "mov", "m4v"].includes(ext);
}
// Validasi intake galeri/arsip/kegiatan/prestasi: foto bebas, video max 100MB.
function pilahMedia(files, maxVideoMB = 100) {
  const semua = files || [];
  const valid = [];
  let tolakTipe = 0, tolakBesar = 0;
  for (const f of semua) {
    if (!f || !f.type) { tolakTipe++; continue; }
    if (f.type.startsWith("image/")) { valid.push(f); continue; }
    if (f.type.startsWith("video/") && isVideoOk(f)) {
      if (f.size > maxVideoMB * 1024 * 1024) { tolakBesar++; continue; }
      valid.push(f);
      continue;
    }
    tolakTipe++;
  }
  return { valid, tolakTipe, tolakBesar };
}
// Preview draft hemat RAM: blob URL di-cache per File (render ulang tidak
// bikin URL baru), tampil cukup 24 pertama + counter. Sisanya tetap ke-upload.
const BATAS_PREVIEW_DRAFT = 24;
function previewURL(file) {
  if (!file) return "";
  try {
    if (file._previewURL) return file._previewURL;
    const url = URL.createObjectURL(file);
    try { file._previewURL = url; } catch {}
    return url;
  } catch { return ""; }
}
function lepasPreview(files) {
  (files || []).forEach((f) => {
    try { if (f && f._previewURL) URL.revokeObjectURL(f._previewURL); } catch {}
    try { if (f) f._previewURL = null; } catch {}
  });
}
// HTML thumbnail untuk grid bento (.item): foto = <img>, video = <video>
// (frame pertama via preload metadata, tanpa autoplay) + tombol play.
const OFFLINE_THUMB_SVG = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="#f5efea"/><text x="50%" y="50%" font-family="sans-serif" font-size="28" fill="#6f6668" text-anchor="middle">Offline</text></svg>'
);

function thumbBento(src, alt, extra = "") {
  const esc = (typeof escapeHtml === "function" ? escapeHtml(String(alt || "")) : String(alt || ""));
  if (!src) {
    return `<img src="${OFFLINE_THUMB_SVG}" alt="${esc}" onload="this.closest('.media-muat')?.classList.add('sudah-muat')" ${extra}>`;
  }
  const sedangOffline = typeof navigator !== "undefined" && navigator.onLine === false;
  if (isVideoPath(src)) {
    if (sedangOffline) {
      return `<img src="${OFFLINE_THUMB_SVG}" alt="${esc}" onload="this.closest('.media-muat')?.classList.add('sudah-muat')" ${extra}>` +
        `<span class="vid-play" aria-hidden="true"><i class="fa-solid fa-play"></i></span>`;
    }
    return `<video src="${src}" alt="" muted playsinline preload="metadata" disablepictureinpicture onloadeddata="this.closest('.media-muat')?.classList.add('sudah-muat')" onerror="this.closest('.media-muat')?.classList.add('sudah-muat')" ${extra}></video>` +
      `<span class="vid-play" aria-hidden="true"><i class="fa-solid fa-play"></i></span>`;
  }
  return `<img src="${src}" alt="${esc}" loading="lazy" onload="this.closest('.media-muat')?.classList.add('sudah-muat')" onerror="this.closest('.media-muat')?.classList.add('sudah-muat');this.style.display='none'" ${extra}>` +
    `<span class="media-muat-loading" aria-hidden="true"><span class="spinner"></span></span>`;
}
// Fallback video lama yang belum punya -thumb.jpg: ganti <img> jadi <video>.
function thumbVideoFallback(img) {
  if (!img) return;
  const src = img.dataset.videoSrc;
  const wrap = img.closest ? img.closest(".media-muat") : null;
  if (!src || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    if (wrap) wrap.classList.add("sudah-muat");
    if (!src) img.style.display = "none";
    else img.src = OFFLINE_THUMB_SVG;
    return;
  }
  const v = document.createElement("video");
  v.src = src;
  v.muted = true;
  v.playsInline = true;
  v.preload = "metadata";
  v.disablePictureInPicture = true;
  const oc = img.getAttribute("onclick");
  if (oc) v.setAttribute("onclick", oc);
  const done = () => { if (wrap) wrap.classList.add("sudah-muat"); };
  const t = setTimeout(done, 3500);
  v.addEventListener("loadeddata", () => { clearTimeout(t); done(); }, { once: true });
  v.addEventListener("error", () => { clearTimeout(t); done(); }, { once: true });
  img.replaceWith(v);
}

// Varian hemat buat grid: load thumb (-thumb.jpg, ratusan px) dulu,
// gagal (data lama belum ada thumb) -> fallback ke full (atau <video>).
function thumbBentoPath(path, alt, extra = "") {
  const full = getFoto(path);
  if (!path) return thumbBento(full, alt, extra);
  const thumb = getThumb(path);
  if (!thumb || thumb === full) return thumbBento(full, alt, extra);
  const esc = (typeof escapeHtml === "function" ? escapeHtml(String(alt || "")) : String(alt || ""));
  if (isVideoPath(full)) {
    return `<img src="${thumb}" alt="${esc}" loading="lazy" data-video-src="${full}" onload="this.closest('.media-muat')?.classList.add('sudah-muat')" onerror="if(typeof thumbVideoFallback==='function')thumbVideoFallback(this);else{this.closest('.media-muat')?.classList.add('sudah-muat');this.style.display='none'}" ${extra}>` +
      `<span class="vid-play" aria-hidden="true"><i class="fa-solid fa-play"></i></span>` +
      `<span class="media-muat-loading" aria-hidden="true"><span class="spinner"></span></span>`;
  }
  return `<img src="${thumb}" alt="${esc}" loading="lazy" data-full="${full}" onload="this.closest('.media-muat')?.classList.add('sudah-muat')" onerror="if(!this.dataset.fb&&navigator.onLine!==false){this.dataset.fb='1';this.src=this.dataset.full;}else{this.closest('.media-muat')?.classList.add('sudah-muat');this.src='${OFFLINE_THUMB_SVG}';}" ${extra}>` +
    `<span class="media-muat-loading" aria-hidden="true"><span class="spinner"></span></span>`;
}

// Upload jawaban form publik (responden tanpa login) memakai path berpola
// formulir/f-<id>-<timestamp>.<ext> — SATU-SATUNYA upload publik yang diizinkan
// Worker (tanpa JWT). Semua path lain wajib JWT + akun OSIS terlink + punya hak.
const POLA_UPLOAD_PUBLIK = /^formulir\/f-\d+-\d+\.[a-z0-9]+$/;

// Minta presigned URL ke Worker (auth via JWT Supabase dari session aktif).
async function r2MintaPresign(op, path, contentType) {
  const key = String(path).replace(/^\/+/, "");
  let token = "";
  let errSess = null;
  try {
    const r = await supa.auth.getSession();
    token = (r && r.data && r.data.session && r.data.session.access_token) || "";
    errSess = r ? r.error : null;
  } catch (e) {
    errSess = e;
  }
  const publik = op === "put" && POLA_UPLOAD_PUBLIK.test(key);
  if (!token && !publik) {
    const punyaUserLokal = typeof OsisAuth !== "undefined" && OsisAuth.getUser && OsisAuth.getUser();
    if (punyaUserLokal && ((typeof navigator !== "undefined" && navigator.onLine === false) || errSess)) {
      const msg = String((errSess && (errSess.message || errSess.name)) || errSess || "");
      if (
        (typeof navigator !== "undefined" && navigator.onLine === false) ||
        (errSess && errSess.name === "AuthRetryableFetchError") ||
        /offline|fetch|network|abort|timeout|retryable/i.test(msg)
      ) {
        throw new Error("Offline — koneksi terputus saat menyiapkan upload.");
      }
    }
    throw new Error("Kamu belum login — login dulu biar bisa upload.");
  }
  const res = await fetchDenganTimeout(R2_PRESIGN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(op === "delete"
      ? { op, path }
      : { op, path, contentType }),
  });
  let body = null;
  try { body = await res.json(); } catch {}
  if (!res.ok) {
    const pesan = (body && body.error) || `Presign gagal (${res.status})`;
    throw new Error(res.status === 401 ? "Sesi habis — login ulang dulu." : pesan);
  }
  if (!body || !body.url) throw new Error("Presign tidak mengembalikan URL.");
  return body;
}

function r2Aktif() {
  return typeof R2_ENABLED !== "undefined" && R2_ENABLED
    && typeof R2_PRESIGN_URL === "string" && R2_PRESIGN_URL.startsWith("http");
}

// =========================================================================
// CACHE - SWR (stale-while-revalidate) biar instant
// Simpen hasil fetch di localStorage, tampilin cache dulu, revalidasi
// di background. Key: osis_cache_<nama>
// =========================================================================
const DbScope = {
  angkatanId(override) {
    if (override !== undefined && override !== null) {
      const n = Number(override);
      return n > 0 ? n : null;
    }
    if (typeof OsisAuth !== "undefined" && OsisAuth.getAngkatanAktif) {
      const id = OsisAuth.getAngkatanAktif();
      return id ? Number(id) : null;
    }
    return null;
  },
  isInternalKey(key) {
    const k = String(key || "");
    return (
      k === "kas" || k === "kas_ringkas" || k === "saldo_awal" ||
      k === "absensi_config" || k === "absensi_acara" || k === "absensi_panitia" ||
      k === "tabungan" || k === "program" ||
      k === "anggota_saya" || k === "nama_pengurus" || k === "osis_users_ringkas" ||
      k === "osis_visitor" ||
      k === "osis_users" || k === "akses_matriks" || k.startsWith("akses_matriks_") ||
      k.startsWith("osis_users_") || k.startsWith("agenda_") ||
      k === "wawancara_calon" || k === "wawancara_tanya" ||
      k === "wawancara_sesi" || k === "wawancara_petugas" ||
      k.startsWith("wawancara_jawaban_") || k.startsWith("wawancara_urutan_") ||
      k.startsWith("wawancara_turunan_") || k.startsWith("wawancara_dokumentasi_") ||
      k.startsWith("tes_")
    );
  },
  async queryAngkatan(buildQ, angkatanId) {
    const angId = DbScope.angkatanId(angkatanId);
    const res = await buildQ(angId);
    if (res && res.error && angId && /angkatan_id|column/i.test(String(res.error.message || ""))) {
      return await buildQ(null);
    }
    return res;
  },
  async queryLintas(buildQ, angkatanId) {
    const hasExplicit = angkatanId !== undefined && angkatanId !== null && Number(angkatanId) > 0;
    const angId = hasExplicit ? Number(angkatanId) : null;
    const res = await buildQ(angId, false);
    if (res && res.error && /angkatan_id|column/i.test(String(res.error.message || ""))) {
      return await buildQ(null, true);
    }
    return res;
  },
};

const BATAS_CACHE_RINGKAS = 15;

// Daftar kunci media-heavy & list panjang yang cukup disimpan 15 item terbaru
// supaya hemat localStorage, cepat dirender, dan tetap tampil saat offline.
function adalahKunciRingkas15(key) {
  const k = String(key || "");
  return (
    k === "gallery" || k === "feed" || k === "kegiatan" ||
    k === "arsip" || k === "pelantikan" || k === "prestasi" ||
    k === "poster" || k === "dokumen" || k === "informasi" ||
    k === "informasi_publik" || k === "notulensi" ||
    k === "aspirasi" || k === "lagu" || k === "changelog" ||
    k === "agenda_all" || k.startsWith("agenda_sb_") || k.startsWith("agenda_view_") ||
    k.startsWith("logs_aktivitas_")
  );
}

const Cache = {
  version: "v3",
  prefix: "osis_cache_",
  key(key) {
    const k = String(key || "");
    if (DbScope.isInternalKey(k)) {
      const angId = DbScope.angkatanId();
      if (angId) return Cache.prefix + Cache.version + "_ang_" + angId + "_" + k;
    }
    return Cache.prefix + Cache.version + "_" + k;
  },
  get(key) {
    try {
      const raw = localStorage.getItem(Cache.key(key));
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return obj.data;
    } catch {
      return null;
    }
  },
  bersihkanLama() {
    try {
      const aktifPrefix = Cache.prefix + Cache.version + "_";
      const kandidat = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(Cache.prefix)) continue;
        if (!k.startsWith(aktifPrefix)) {
          kandidat.push({ k, t: 0 });
          continue;
        }
        try {
          const obj = JSON.parse(localStorage.getItem(k) || "{}");
          kandidat.push({ k, t: Number(obj.t || 0) });
        } catch {
          kandidat.push({ k, t: 0 });
        }
      }
      kandidat.sort((a, b) => a.t - b.t);
      kandidat.slice(0, Math.max(5, Math.ceil(kandidat.length / 3))).forEach((x) => {
        try { localStorage.removeItem(x.k); } catch {}
      });
    } catch {}
  },
  set(key, data) {
    try {
      let simpanData = data;
      if (adalahKunciRingkas15(key) && Array.isArray(simpanData) && simpanData.length > BATAS_CACHE_RINGKAS) {
        simpanData = simpanData.slice(0, BATAS_CACHE_RINGKAS);
      }
      let payload = JSON.stringify({ data: simpanData, t: Date.now(), v: Cache.version });
      if (payload.length > 250000) {
        if (Array.isArray(simpanData) && simpanData.length > 1) {
          const potong = Math.max(10, Math.floor((simpanData.length * 200000) / payload.length));
          payload = JSON.stringify({ data: simpanData.slice(0, potong), t: Date.now(), v: Cache.version });
        }
        if (payload.length > 250000) return;
      }
      const storageKey = Cache.key(key);
      try {
        localStorage.setItem(storageKey, payload);
      } catch {
        Cache.bersihkanLama();
        localStorage.setItem(storageKey, payload);
      }
    } catch {}
  },
  del(key) {
    try {
      localStorage.removeItem(Cache.key(key));
    } catch {}
  },
  delPrefix(prefix) {
    try {
      const angId = DbScope.angkatanId();
      const fullPrefix = angId
        ? Cache.prefix + Cache.version + "_ang_" + angId + "_" + prefix
        : Cache.prefix + Cache.version + "_" + prefix;
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith(fullPrefix)) localStorage.removeItem(k);
      });
    } catch {}
  },
  delMany(keys) {
    keys.forEach((key) => Cache.del(key));
  },
};

// Deteksi error murni karena jaringan mati / timeout (bukan error auth / SQL).
function adalahOfflineErr(err) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const m = String((err && (err.message || err.details || err.name)) || err || "");
  return /offline|failed to fetch|networkerror|network request failed|load failed|abort|timed? ?out|fetch tidak tersedia/i.test(m);
}

// Simpan list ke Cache tanpa mengecilkan cache penuh bila pemanggil cuma minta
// batch kecil (mis. Dashboard minta 4-8 baris terbaru).
function simpanListCache(key, rows, utuh = false) {
  if (!Array.isArray(rows)) return;
  if (utuh) {
    Cache.set(key, rows);
    return;
  }
  const lama = Cache.get(key);
  if (!Array.isArray(lama) || rows.length >= lama.length) {
    Cache.set(key, rows);
    return;
  }
  if (!rows.length) return;
  const idsBaru = new Set(rows.map((r) => String(r && r.id)));
  Cache.set(key, rows.concat(lama.filter((r) => !idsBaru.has(String(r && r.id)))));
}

// Ambil fallback offline dari cache lintas-angkatan (+ saring bila angkatanId diminta).
function ambilLintasOffline(key, angkatanId, limit) {
  const c = Cache.get(key);
  if (!Array.isArray(c)) return null;
  let hasil = c;
  if (angkatanId !== undefined && angkatanId !== null && Number(angkatanId) > 0) {
    const target = Number(angkatanId);
    hasil = c.filter((r) => !r || r.angkatan_id == null || Number(r.angkatan_id) === target);
  }
  return limit ? hasil.slice(0, limit) : hasil;
}

// =========================================================================
// DEVICE ID - id unik per perangkat (buat limit harian & visitor)
// Disimpan dobel: localStorage + cookie (2 tahun). Kalo salah satunya
// kehapus (clear data, dll), id lamanya masih kebaca - anti nambah
// kunjungan palsu dari perangkat yang sama.
// =========================================================================

const DEVICE_COOKIE = "osis_did";

function bacaCookie(nama) {
  const m = document.cookie.match(
    new RegExp("(?:^|;\\s*)" + nama + "=([^;]*)"),
  );
  return m ? decodeURIComponent(m[1]) : "";
}

function simpanCookie(nama, nilai) {
  document.cookie =
    nama +
    "=" +
    encodeURIComponent(nilai) +
    ";max-age=63072000;path=/;SameSite=Lax";
}

function getDeviceId() {
  let id = localStorage.getItem("osis_device_id") || bacaCookie(DEVICE_COOKIE);
  if (!id) {
    id =
      "dev_" +
      Date.now().toString(36) +
      "_" +
      Math.random().toString(36).slice(2, 10);
  }
  localStorage.setItem("osis_device_id", id);
  simpanCookie(DEVICE_COOKIE, id);
  return id;
}

// Nama perangkat friendly dari user-agent (buat list di popup visitor)
function namaPerangkat() {
  const ua = navigator.userAgent || "";
  let m;
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  // Android: model HP sering kebawa di UA (cth: SM-A155F, Redmi Note 12)
  m = ua.match(/Android[\s\d.]*;\s*([^;)]+?)\s*(?:Build\/|\))/i);
  if (m) {
    const model = m[1].trim().replace(/\s+/g, " ");
    if (!model || model.toLowerCase() === "k") return "Android";
    return model.slice(0, 32);
  }
  m = ua.match(/Android\s([\d.]+)/i);
  if (m) return "Android " + m[1];
  if (/Windows/i.test(ua)) {
    const br = /Edg\//i.test(ua)
      ? "Edge"
      : /OPR\//i.test(ua)
        ? "Opera"
        : /Chrome/i.test(ua)
          ? "Chrome"
          : /Firefox/i.test(ua)
            ? "Firefox"
            : "";
    return br ? "Windows · " + br : "Windows";
  }
  if (/Macintosh|Mac OS X/i.test(ua)) return "Mac";
  if (/Linux/i.test(ua)) return "Linux";
  return "Unknown";
}

// Info perangkat buat dicatat: tipe, user-agent mentah, resolusi layar
function infoPerangkat() {
  const ua = navigator.userAgent || "";
  let tipe = "Desktop";
  if (
    /iPad|Tablet|PlayBook|Silk/i.test(ua) ||
    (/Android/i.test(ua) && !/Mobile/i.test(ua))
  ) {
    tipe = "Tablet";
  } else if (/Mobi|iPhone|iPod|Android/i.test(ua)) {
    tipe = "Mobile";
  }
  return {
    tipe: tipe,
    ua: ua,
    resolusi: window.screen
      ? window.screen.width + "x" + window.screen.height
      : "",
  };
}

// Mode akses: "app" = dibuka dari PWA ter-install (standalone),
// "browser" = dibuka dari tab browser biasa.
// User-Agent app & browser SAMA, jadi wajib deteksi client-side.
function modeAkses() {
  try {
    if (
      window.matchMedia &&
      window.matchMedia("(display-mode: standalone)").matches
    )
      return "app";
    if (window.navigator && window.navigator.standalone === true) return "app"; // iOS
    if (document.referrer && document.referrer.indexOf("android-app://") === 0)
      return "app"; // TWA / Play wrapper
  } catch {}
  return "browser";
}

// Nama buat kolom name di tabel visitor:
// - login OSIS -> nama anggota
// - login biasa -> nama akun
// - anonim -> kosong (biar ga ngehapus nama lama yang udah kesimpen)
function getVisitorName() {
  try {
    const u =
      typeof OsisAuth !== "undefined" && OsisAuth.getUser
        ? OsisAuth.getUser()
        : null;
    if (!u) return "";
    if (u.mode === "osis") return String(u.nama || "").trim();
    if (u.mode === "biasa") return String(u.nama || u.username || "").trim();
    return String(u.nickname || "").trim(); // guest LEGACY (sisa sesi lama)
  } catch {
    return "";
  }
}

// Kunci identitas login buat kolom user_key di tabel visitor:
// - login OSIS -> "osis:<id>" (stabil walau nama diganti)
// - login biasa -> "biasa:<id>" (stabil walau nama diganti)
// - anonim -> "" (tetap dihitung per device, ga digabung)
// Dipake server buat nimpa: 1 user = 1 baris walau pindah device.
// LEGACY "guest:<nickname>" cuma sisa baris lama (guest sudah dihapus).
function getVisitorKey() {
  try {
    const u =
      typeof OsisAuth !== "undefined" && OsisAuth.getUser
        ? OsisAuth.getUser()
        : null;
    if (!u) return "";
    if (u.mode === "osis") {
      const id = String(u.id ?? u.username ?? "")
        .trim()
        .toLowerCase();
      return id ? "osis:" + id : "";
    }
    if (u.mode === "biasa") {
      const id = String(u.id ?? u.username ?? "")
        .trim()
        .toLowerCase();
      return id ? "biasa:" + id : "";
    }
    const nick = String(u.nickname || "")
      .trim()
      .toLowerCase();
    return nick ? "guest:" + nick : "";
  } catch {
    return "";
  }
}

// =========================================================================
// AUTH - akun OSIS dari tabel osis_users + akun biasa dari tabel biasa_users.
// Keduanya login via Supabase Auth (JWT) dengan email sintetis:
// OSIS: osis-<id>@domain (+ auth_email tersimpan); biasa: biasa-<id>@domain.
// Kolom password plaintext SUDAH dimatikan (migrasi-auth-2-kunci.sql) —
// JANGAN pernah select kolom password dari client lagi.
// Tabel biasa_users bahkan tidak punya kolom password sama sekali.
// =========================================================================

// Email login: pakai auth_email tersimpan (<nama>@domain, dari migrasi bulk).
// Fallback deterministik osis-<id>@domain (dipakai alur klaim mandiri).
function emailUntukOsis(row) {
  const tersimpan = row && String(row.auth_email || "").trim();
  if (tersimpan && tersimpan.includes("@")) return tersimpan;
  return `osis-${row.id}@${AUTH_EMAIL_DOMAIN}`;
}

// Email fallback klaim mandiri (deterministik, anti-bentrok nama kembar).
function emailKlaimOsis(id) {
  return `osis-${id}@${AUTH_EMAIL_DOMAIN}`;
}

// Ambil akun OSIS by username (TANPA password — verifikasi via Auth API).
// Fallback ke kolom minimal kalau migrasi foto/bio/auth_id belum di-run.
async function getOsisUser(username) {
  try {
    const { data, error } = await supa.rpc("cari_osis_login", {
      p_username: username || "",
    });
    if (!error) return data || null;
    if (!/cari_osis_login|PGRST202|42883|not found|does not exist/i.test(String(error.message || ""))) {
      throw error;
    }
  } catch (e) {
    if (!/cari_osis_login|PGRST202|42883|not found|does not exist/i.test(String(e.message || ""))) {
      throw e;
    }
  }
  try {
    const { data, error } = await supa
      .from("osis_users")
      .select("id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, auth_id, auth_email")
      .eq("username", username)
      .maybeSingle();
    if (error) throw error;
    return data || null;
  } catch (err) {
    if (!String(err.message || "").match(/foto|bio|angkatan|angkatan_id|auth_id|auth_email|column/i)) throw err;
    const { data, error } = await supa
      .from("osis_users")
      .select("id, username, nama, jabatan")
      .eq("username", username)
      .maybeSingle();
    if (error) throw error;
    return data ? { ...data, foto: "", bio: "" } : null;
  }
}

// Ambil akun OSIS by id (buat refresh profil — TANPA password).
async function getOsisUserById(id) {
  try {
    const { data, error } = await supa
      .from("osis_users")
      .select("id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, auth_id, auth_email")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data || null;
  } catch (err) {
    if (!String(err.message || "").match(/foto|bio|angkatan|angkatan_id|auth_id|auth_email|column/i)) throw err;
    const { data, error } = await supa
      .from("osis_users")
      .select("id, username, nama, jabatan")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? { ...data, foto: "", bio: "" } : null;
  }
}

// Ambil akun OSIS dari session Auth (pemetaan auth.users -> osis_users).
async function getOsisUserByAuthId(authId) {
  if (!authId) return null;
  try {
    const { data, error } = await supa
      .from("osis_users")
      .select("id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, auth_id, auth_email")
      .eq("auth_id", authId)
      .maybeSingle();
    if (error) throw error;
    return data || null;
  } catch (err) {
    if (!String(err.message || "").match(/foto|bio|angkatan|angkatan_id|auth_id|auth_email|column/i)) throw err;
    return null;
  }
}

// =========================================================================
// AKUN BIASA - publik terdaftar (username + nama + password via Auth).
// Tabel biasa_users. TIDAK punya hak OSIS apa pun (semua guard mode==="osis"
// otomatis menolak). Dipakai buat vote polling + nama visitor.
// Username unik global lawan osis_users (dicek server di daftar_biasa).
// =========================================================================

// Email Auth sintetis akun biasa: biasa-<id>@domain.
function emailKlaimBiasa(id) {
  return `biasa-${id}@${AUTH_EMAIL_DOMAIN}`;
}

// Email login: auth_email tersimpan, fallback deterministik biasa-<id>@domain.
function emailUntukBiasa(row) {
  const tersimpan = row && String(row.auth_email || "").trim();
  if (tersimpan && tersimpan.includes("@")) return tersimpan;
  return emailKlaimBiasa(row.id);
}

// Ambil akun biasa by username (TANPA password — verifikasi via Auth API).
async function getBiasaUser(username) {
  try {
    const { data, error } = await supa.rpc("cari_biasa_login", {
      p_username: username || "",
    });
    if (!error) return data || null;
    if (!/cari_biasa_login|PGRST202|42883|not found|does not exist/i.test(String(error.message || ""))) {
      throw error;
    }
  } catch (e) {
    if (!/cari_biasa_login|PGRST202|42883|not found|does not exist/i.test(String(e.message || ""))) {
      throw e;
    }
  }
  const { data, error } = await supa
    .from("biasa_users")
    .select("id, username, nama, auth_id, auth_email")
    .eq("username", username)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

// Ambil akun biasa by id (buat refresh — TANPA password).
async function getBiasaUserById(id) {
  const { data, error } = await supa
    .from("biasa_users")
    .select("id, username, nama, auth_id, auth_email")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

// Ambil akun biasa dari session Auth (pemetaan auth.users -> biasa_users).
async function getBiasaUserByAuthId(authId) {
  if (!authId) return null;
  const { data, error } = await supa
    .from("biasa_users")
    .select("id, username, nama, auth_id, auth_email")
    .eq("auth_id", authId)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

// Update profil OSIS (nama + bio + foto PP) - validasi akun di server
async function updateOsisProfil(userId, nama, bio, foto) {
  const { data, error } = await supa.rpc("update_osis_profil", {
    p_user_id: userId,
    p_nama: nama,
    p_bio: bio,
    p_foto: foto,
  });
  if (error) throw error;
  cekOk(data);
}

// Ganti username OSIS (harus unik) - return OK atau throw ERR_TAKEN/ERR_INVALID
async function gantiOsisUsername(userId, username) {
  const { data, error } = await supa.rpc("ganti_osis_username", {
    p_user_id: userId,
    p_username: username,
  });
  if (error) throw error;
  cekOk(data);
}

// LEGACY, tidak dipakai lagi sejak migrasi Supabase Auth (password dipegang
// Auth bcrypt, bukan kolom plaintext). dipertahankan biar cache lama tidak pecah.
// Ganti password sekarang via supa.auth.updateUser (lihat profil.js).
async function gantiOsisPassword(userId, oldPw, newPw) {
  const { data, error } = await supa.rpc("ganti_osis_password", {
    p_user_id: userId,
    p_old: oldPw,
    p_new: newPw,
  });
  if (error) throw error;
  cekOk(data);
}

// =========================================================================
// PUBLIC
// =========================================================================

// Ketua & wakil semua tahun
async function getPimpinan() {
  try {
    const { data, error } = await supa
      .from("pimpinan")
      .select("*")
      .order("tahun", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    Cache.set("pimpinan", rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("pimpinan");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

// Daftar master angkatan (hanya untuk akun OSIS login).
async function getAngkatanList(force = false) {
  if (!force) {
    const cached = Cache.get("angkatan_list");
    if (Array.isArray(cached) && cached.length) {
      if (typeof OsisAuth !== "undefined" && OsisAuth.setAngkatanList) {
        OsisAuth.setAngkatanList(cached);
      }
      return cached;
    }
  }
  try {
    const { data, error } = await supa.rpc("angkatan_list");
    if (error) throw error;
    if (data && data.error) {
      if (data.error === "ERR_NO_AUTH") return [];
      throw new Error(data.error);
    }
    const list = Array.isArray(data) ? data : [];
    Cache.set("angkatan_list", list);
    if (typeof OsisAuth !== "undefined" && OsisAuth.setAngkatanList) {
      OsisAuth.setAngkatanList(list);
    }
    return list;
  } catch (err) {
    if (/angkatan_list|PGRST202|42883|does not exist/i.test(String(err.message || ""))) {
      return [];
    }
    const fallback = (typeof OsisAuth !== "undefined" && OsisAuth.getAngkatanList)
      ? OsisAuth.getAngkatanList() : [];
    if (fallback.length) return fallback;
    throw err;
  }
}

async function angkatanSimpan(userId, f) {
  const { data, error } = await supa.rpc("angkatan_simpan", {
    p_user_id: userId,
    p_id: f.id ? Number(f.id) : null,
    p_kode: f.kode || "",
    p_nama: f.nama || "",
    p_urutan: Number(f.urutan ?? 0),
    p_tahun: f.tahun ? Number(f.tahun) : null,
    p_aktif: f.aktif !== false,
  });
  if (error) throw error;
  Cache.del("angkatan_list");
  return data;
}

async function angkatanHapus(userId, id) {
  const { data, error } = await supa.rpc("angkatan_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  Cache.del("angkatan_list");
  return data;
}

// Anggota simple per angkatan (nama, kelas, tahun, jabatan, username) — urut nama A-Z.
// Dipakai absen & admin anggota. Biodata lengkap ada di tabel pengurus.
async function getAnggota(angkatanId) {
  const tanpaFilter = angkatanId === undefined || angkatanId === null || !Number(angkatanId);
  try {
    const { data, error } = await DbScope.queryLintas((angId, skipAngCol) => {
      let q = supa
        .from("anggota")
        .select("id, tahun, nama, jabatan, kelas, username, created_at" + (skipAngCol ? "" : ", angkatan_id"))
        .order("tahun", { ascending: true })
        .order("nama", { ascending: true });
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (tanpaFilter) Cache.set("anggota", rows);
    else simpanListCache("anggota", rows, false);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const fb = ambilLintasOffline("anggota", angkatanId);
      if (fb) return fb;
    }
    throw err;
  }
}

// Pengurus semua tahun (biodata lengkap) — urut jabatan/urutan.
// Dipakai halaman pengurus, homepage struktur & dashboard.
async function getPengurus() {
  try {
    const { data, error } = await supa
      .from("pengurus")
      .select("*")
      .order("tahun", { ascending: true })
      .order("urutan", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    Cache.set("pengurus", rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("pengurus");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

// Periode + status aktif (tabel periode) — nentuin tahun mana yang dipakai
// roster absen. Cuma tahun aktif yang muncul (cth: 2026 & 2027 aktif).
async function getPeriode() {
  try {
    const { data, error } = await supa
      .from("periode")
      .select("tahun, aktif")
      .order("tahun", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    Cache.set("periode", rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("periode");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

// Seksi bidang & BPH
async function getSekbid() {
  try {
    const { data, error } = await supa
      .from("sekbid")
      .select("*")
      .order("urutan", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    Cache.set("sekbid", rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("sekbid");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

// Foto halaman web (tabel web_foto)
async function getWebFoto() {
  try {
    const { data, error } = await supa
      .from("web_foto")
      .select("*")
      .order("kunci", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    Cache.set("web_foto", rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("web_foto");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

// Kirim aspirasi siswa - lewat RPC biar bisa dilimit per device per hari
async function kirimAspirasi(nama, kelas, isi, isPrivate = false) {
  const { data, error } = await supa.rpc("kirim_aspirasi_terbatas", {
    p_device_id: getDeviceId(),
    p_nama: nama,
    p_kelas: kelas,
    p_isi: isi,
    p_is_private: !!isPrivate,
  });
  if (error) throw error;
  cekOk(data);
}

// Ambil aspirasi terbaru buat ditampilkan (terbaru di atas, default 50/halaman)
async function getAspirasi(limit = 50, offset = 0) {
  try {
    try {
      const { data, error } = await supa.rpc("aspirasi_list_publik", {
        p_device_id: getDeviceId(),
        p_limit: limit,
        p_offset: offset,
      });
      if (!error && Array.isArray(data)) {
        if (!offset) simpanListCache("aspirasi", data, data.length < limit);
        return data;
      }
      if (error && !/aspirasi_list_publik|PGRST202|42883|not found|does not exist/i.test(String(error.message || ""))) {
        throw error;
      }
    } catch (e) {
      if (!/aspirasi_list_publik|PGRST202|42883|not found|does not exist/i.test(String(e.message || ""))) {
        throw e;
      }
    }
    let { data, error } = await supa
      .from("aspirasi")
      .select("id, nama, kelas, isi, is_private, balasan, dibalas_oleh, dibalas_at, created_at")
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    // Fallback: DB belum dimigrasi (kolom balasan belum ada) -> select lama.
    if (error && String(error.message || "").match(/balasan|dibalas|schema cache|column/i)) {
      const fb = await supa
        .from("aspirasi")
        .select("id, nama, kelas, isi, is_private, created_at")
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);
      if (fb.error) throw fb.error;
      const rowsFb = (fb.data || []).map(r => ({ ...r, device_id: "", balasan: "", dibalas_oleh: "", dibalas_at: null }));
      if (!offset) simpanListCache("aspirasi", rowsFb, rowsFb.length < limit);
      return rowsFb;
    }
    if (error) throw error;
    const rows = (data || []).map(r => ({ device_id: "", ...r }));
    if (!offset) simpanListCache("aspirasi", rows, rows.length < limit);
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const c = Cache.get("aspirasi");
      if (Array.isArray(c)) return c.slice(0, limit);
    }
    throw err;
  }
}

// Hapus aspirasi milik sendiri (device_id dicek di server)
async function hapusAspirasiSendiri(id) {
  const { data, error } = await supa.rpc("hapus_aspirasi_own", {
    p_device_id: getDeviceId(),
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// Cek sakelar buka/tutup aspirasi & lagu + batas harian dari tabel pengaturan
async function cekStatusAspirasi() {
  try {
    const { data, error } = await supa
      .from("pengaturan")
      .select("nilai")
      .eq("kunci", "status_aspirasi")
      .maybeSingle();
    if (error) throw error;
    return data ? String(data.nilai).trim().toUpperCase() : "BUKA";
  } catch (err) {
    console.error("Gagal baca sakelar aspirasi, default BUKA", err);
    return "BUKA";
  }
}

async function cekStatusLagu() {
  try {
    const { data, error } = await supa
      .from("pengaturan")
      .select("nilai")
      .eq("kunci", "status_lagu")
      .maybeSingle();
    if (error) throw error;
    return data && data.nilai ? String(data.nilai).trim().toUpperCase() : "BUKA";
  } catch (err) {
    console.error("Gagal baca sakelar lagu, default BUKA", err);
    return "BUKA";
  }
}

async function getBatasAspirasi() {
  try {
    const { data, error } = await supa
      .from("pengaturan")
      .select("nilai")
      .eq("kunci", "batas_harian_aspirasi")
      .maybeSingle();
    if (error) throw error;
    const n = data && data.nilai != null ? parseInt(String(data.nilai).trim(), 10) : 1;
    return Number.isFinite(n) && n >= 0 ? Math.min(50, n) : 1;
  } catch {
    return 1;
  }
}

async function getBatasLagu() {
  try {
    const { data, error } = await supa
      .from("pengaturan")
      .select("nilai")
      .eq("kunci", "batas_harian_lagu")
      .maybeSingle();
    if (error) throw error;
    const n = data && data.nilai != null ? parseInt(String(data.nilai).trim(), 10) : 1;
    return Number.isFinite(n) && n >= 0 ? Math.min(50, n) : 1;
  } catch {
    return 1;
  }
}

// Kirim request lagu (radio jam istirahat) - lewat RPC biar bisa dilimit
async function kirimRequestLagu(judul, penyanyi, pesan, nama) {
  const { data, error } = await supa.rpc("kirim_lagu_terbatas", {
    p_device_id: getDeviceId(),
    p_judul: judul,
    p_penyanyi: penyanyi,
    p_pesan: pesan,
    p_nama: nama,
  });
  if (error) throw error;
  cekOk(data);
}

// Catat kunjungan unik per perangkat (1x per hari WIB), return total kunjungan.
// Kalo login, kirim user_key juga biar server bisa nimpa: user sama di
// device lain ga jadi dobel, disatuin ke device terbaru (jumlah digabung).
async function catatVisitor() {
  const info = infoPerangkat();
  const payload = {
    p_key: getDeviceId(),
    p_label: namaPerangkat(),
    p_tipe: info.tipe,
    p_ua: info.ua,
    p_resolusi: info.resolusi,
    p_name: getVisitorName(),
    p_user_key: getVisitorKey(),
    p_mode: modeAkses(),
  };
  let { data, error } = await supa.rpc("tambah_visitor_unik", payload);
  // Fallback: kalo function baru (7 param) belum di-run di Supabase,
  // ulangi tanpa p_user_key biar kunjungan tetap kecatet.
  if (
    error &&
    String(error.message || "").match(/p_user_key|function|signature|argument/i)
  ) {
    const fb = await supa.rpc("tambah_visitor_unik", {
      p_key: payload.p_key,
      p_label: payload.p_label,
      p_tipe: payload.p_tipe,
      p_ua: payload.p_ua,
      p_resolusi: payload.p_resolusi,
      p_name: payload.p_name,
    });
    data = fb.data;
    error = fb.error;
  }
  if (error) throw error;
  return data || 0;
}

// =========================================================================
// AKTIVITAS + PRESENCE — heartbeat tiap 60 detik (last_seen + halaman aktif)
// + log segala aksi user (upload, like, simpan, dsb.). Semua fire-and-forget:
// TIDAK PERNAH melempar error ke pemanggil biar tracking ga ganggu UX.
// =========================================================================

// Sentuh presence: lagi online di halaman apa (tanpa ubah jumlah kunjungan)
async function aktivitasHeartbeat(halaman) {
  try {
    await supa.rpc("aktivitas_heartbeat", {
      p_device_id: getDeviceId(),
      p_user_key: getVisitorKey(),
      p_nama: getVisitorName(),
      p_halaman: halaman || "",
      p_mode: modeAkses(),
    });
  } catch {}
}

// Catat 1 aksi user. Balikin id baris (0 = didedupe/gagal, aman diabaikan).
async function aktivitasCatat(aksi, halaman, detail) {
  try {
    const { data } = await supa.rpc("aktivitas_catat", {
      p_device_id: getDeviceId(),
      p_user_key: getVisitorKey(),
      p_nama: getVisitorName(),
      p_aksi: aksi || "",
      p_halaman: halaman || "",
      p_detail: detail || "",
      p_mode: modeAkses(),
    });
    return data || 0;
  } catch {
    return 0;
  }
}

// List aktivitas terbaru (popup visitor + halaman Logs; dukung offset buat muat lagi)
async function aktivitasList(limit, offset, angkatanId) {
  const kunci = "logs_aktivitas_" + (angkatanId === undefined || angkatanId === null ? "all" : String(angkatanId));
  const lim = limit || 30;
  const off = offset || 0;
  try {
    const params = { p_limit: lim, p_offset: off };
    if (angkatanId !== undefined) params.p_angkatan_id = angkatanId;
    const { data, error } = await supa.rpc("aktivitas_list", params);
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    if (!off) simpanListCache(kunci, rows, rows.length < lim);
    return rows;
  } catch (err) {
    if (!off && adalahOfflineErr(err)) {
      const c = Cache.get(kunci);
      if (Array.isArray(c)) return c.slice(0, lim);
    }
    throw err;
  }
}

// Helper global: catat aksi dari modul mana pun. Aman dipanggil walau
// aktivitas.js belum dimuat / RPC belum dimigrasi (no-op diam-diam).
function catatAksi(aksi, detail) {
  try {
    if (typeof Aktivitas !== "undefined" && Aktivitas.aksi) {
      Aktivitas.aksi(aksi, detail);
    } else {
      aktivitasCatat(aksi, "", detail || "");
    }
  } catch {}
}

// Ambil request lagu terbaru (paging: awal 30, +30 tiap klik "Muat lebih banyak")
async function getRequestLagu(batas = 30) {
  const n = Math.min(200, Math.max(1, parseInt(batas, 10) || 30));
  try {
    try {
      const { data, error } = await supa.rpc("lagu_list_publik", {
        p_device_id: getDeviceId(),
        p_batas: n,
      });
      if (!error && Array.isArray(data)) {
        simpanListCache("lagu", data, data.length < n);
        return data;
      }
      if (error && !/lagu_list_publik|PGRST202|42883|not found|does not exist/i.test(String(error.message || ""))) {
        throw error;
      }
    } catch (e) {
      if (!/lagu_list_publik|PGRST202|42883|not found|does not exist/i.test(String(e.message || ""))) {
        throw e;
      }
    }
    const kolom = "id, judul, penyanyi, pesan, nama, selesai, balasan, dibalas_oleh, dibalas_at, created_at";
    let { data, error } = await supa
      .from("lagu_requests")
      .select(kolom)
      .order("created_at", { ascending: false })
      .range(0, n - 1);
    // Fallback: DB belum dimigrasi (kolom balasan belum ada) -> tanpa kolom balasan.
    if (error && String(error.message || "").match(/balasan|dibalas/i)) {
      const fb = await supa
        .from("lagu_requests")
        .select("id, judul, penyanyi, pesan, nama, selesai, created_at")
        .order("created_at", { ascending: false })
        .range(0, n - 1);
      if (fb.error) throw fb.error;
      const rowsFb = (fb.data || []).map(r => ({ ...r, device_id: "", balasan: "", dibalas_oleh: "", dibalas_at: null }));
      simpanListCache("lagu", rowsFb, rowsFb.length < n);
      return rowsFb;
    }
    // Fallback: DB belum dimigrasi (kolom selesai belum ada) -> select lama.
    if (error && String(error.message || "").match(/selesai|schema cache|column/i)) {
      const fb = await supa
        .from("lagu_requests")
        .select("id, judul, penyanyi, pesan, nama, created_at")
        .order("created_at", { ascending: false })
        .range(0, n - 1);
      if (fb.error) throw fb.error;
      const rowsFb2 = (fb.data || []).map(r => ({ ...r, device_id: "", selesai: false }));
      simpanListCache("lagu", rowsFb2, rowsFb2.length < n);
      return rowsFb2;
    }
    if (error) throw error;
    const rows = (data || []).map(r => ({ device_id: "", ...r }));
    simpanListCache("lagu", rows, rows.length < n);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("lagu");
      if (Array.isArray(c)) return c.slice(0, n);
    }
    throw err;
  }
}

// Total request lagu di server (dihitung Postgres, bukan jumlah baris yang
// ke-load). Buat badge jumlah pas paging — head:true = cuma ambil angkanya.
async function getLaguCount() {
  const { count, error } = await supa
    .from("lagu_requests")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count || 0;
}

// Hapus request lagu milik sendiri (device_id dicek di server)
async function hapusLaguSendiri(id) {
  const { data, error } = await supa.rpc("hapus_lagu_own", {
    p_device_id: getDeviceId(),
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// Hapus aspirasi/lagu oleh OSIS (boleh hapus punya siapa aja)
async function hapusAspirasiOsis(userId, id) {
  const { data, error } = await supa.rpc("hapus_aspirasi_osis", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}
async function hapusLaguOsis(userId, id) {
  const { data, error } = await supa.rpc("hapus_lagu_osis", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// Edit aspirasi milik sendiri (device_id + 1 jam dicek di server)
async function editAspirasiSendiri(id, nama, kelas, isi) {
  const { data, error } = await supa.rpc("edit_aspirasi_own", {
    p_device_id: getDeviceId(),
    p_id: id,
    p_nama: nama,
    p_kelas: kelas,
    p_isi: isi,
  });
  if (error) throw error;
  cekOk(data);
}

// Edit request lagu milik sendiri (device_id + 1 jam dicek di server)
async function editLaguSendiri(id, judul, penyanyi, pesan, nama) {
  const { data, error } = await supa.rpc("edit_lagu_own", {
    p_device_id: getDeviceId(),
    p_id: id,
    p_judul: judul,
    p_penyanyi: penyanyi,
    p_pesan: pesan,
    p_nama: nama,
  });
  if (error) throw error;
  cekOk(data);
}

// Edit aspirasi/lagu oleh OSIS (boleh ubah punya siapa aja)
async function editAspirasiOsis(userId, id, nama, kelas, isi) {
  const { data, error } = await supa.rpc("edit_aspirasi_osis", {
    p_user_id: userId,
    p_id: id,
    p_nama: nama,
    p_kelas: kelas,
    p_isi: isi,
  });
  if (error) throw error;
  cekOk(data);
}
async function editLaguOsis(userId, id, judul, penyanyi, pesan, nama) {
  const { data, error } = await supa.rpc("edit_lagu_osis", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_penyanyi: penyanyi,
    p_pesan: pesan,
    p_nama: nama,
  });
  if (error) throw error;
  cekOk(data);
}

// Balas aspirasi / request lagu oleh OSIS (super_admin / hak halaman).
// p_balasan kosong = hapus balasan yang ada.
async function balasAspirasiOsis(userId, id, balasan) {
  const { data, error } = await supa.rpc("balas_aspirasi_osis", {
    p_user_id: userId,
    p_id: id,
    p_balasan: balasan,
  });
  if (error) throw error;
  cekOk(data);
}
async function balasLaguOsis(userId, id, balasan) {
  const { data, error } = await supa.rpc("balas_lagu_osis", {
    p_user_id: userId,
    p_id: id,
    p_balasan: balasan,
  });
  if (error) throw error;
  cekOk(data);
}

// Tandai selesai / batalkan request lagu (KHUSUS super_admin)
async function tandaiLaguSelesai(userId, id, selesai = true) {
  const { data, error } = await supa.rpc("tandai_lagu_selesai", {
    p_user_id: userId,
    p_id: id,
    p_selesai: !!selesai,
  });
  if (error) throw error;
  cekOk(data);
}

// =========================================================================
// POLLING WAKETOS - kandidat publik + vote 1x (wajib login) + hasil live
// Vote TIDAK masuk Outbox (wajib online biar tidak dobel). Kelola kandidat
// + buka/tutup + reset butuh hak "polling" (diatur super_admin di Akses).
// =========================================================================
async function getPollingKandidat() {
  const { data, error } = await supa
    .from("polling_kandidat")
    .select("id, nomor, nama, kelas, foto, visi, misi, display_order, pengunggah, created_at")
    .order("display_order", { ascending: true })
    .order("nomor", { ascending: true });
  if (error) throw error;
  return data || [];
}

// Hasil live: { perKandidat: {id: jumlah}, total }
// Sekali panggil (RPC polling_hasil_total). Kalau DB belum dimigrasi,
// otomatis fallback ke 2 RPC lama dan diingat untuk tick berikutnya.
let _pollingHasilTotalOK = null;
async function getPollingHasil() {
  if (_pollingHasilTotalOK !== false) {
    try {
      const { data, error } = await supa.rpc("polling_hasil_total");
      if (error) throw error;
      _pollingHasilTotalOK = true;
      const map = {};
      ((data && data.hasil) || []).forEach((h) => {
        map[String(h.kandidat_id)] = Number(h.jumlah) || 0;
      });
      return { perKandidat: map, total: Number((data && data.total) || 0) };
    } catch (err) {
      const msg = String((err && err.message) || "");
      const hilang =
        (err && (err.code === "PGRST202" || err.code === "42883")) ||
        /not found|does not exist/i.test(msg);
      if (!hilang) throw err;
      _pollingHasilTotalOK = false;
    }
  }
  const [hasil, total] = await Promise.all([
    supa.rpc("polling_hasil").then((r) => {
      if (r.error) throw r.error;
      return r.data || [];
    }),
    supa.rpc("polling_total").then((r) => {
      if (r.error) throw r.error;
      return Number(r.data) || 0;
    }),
  ]);
  const map = {};
  (hasil || []).forEach((h) => {
    map[String(h.kandidat_id)] = Number(h.jumlah) || 0;
  });
  return { perKandidat: map, total };
}

// Kandidat yang dipilih perangkat ini (id / null kalau belum vote)
async function getPollingSuaraSaya() {
  const { data, error } = await supa.rpc("polling_suara_saya", {
    p_device_id: getDeviceId(),
  });
  if (error) throw error;
  return data == null ? null : Number(data);
}

// Vote. userKey/nama diambil dari sesi login (biasa / OSIS).
// Return: "OK" (baru) / "OK_GANTI" (pindah pilihan) / "OK_SAMA".
async function votePolling(kandidatId) {
  const u =
    typeof OsisAuth !== "undefined" && OsisAuth.getUser
      ? OsisAuth.getUser()
      : null;
  if (!u) throw new Error("ERR_NO_LOGIN");
  let key = "";
  let nama = "";
  if (u.mode === "osis" && u.id) {
    key = "osis:" + u.id;
    nama = u.nama || u.username || "";
  } else if (u.mode === "biasa" && u.id) {
    key = "biasa:" + u.id;
    nama = u.nama || u.username || "";
  } else {
    throw new Error("ERR_NO_LOGIN");
  }
  const { data, error } = await supa.rpc("vote_polling", {
    p_device_id: getDeviceId(),
    p_user_key: key,
    p_nama: nama,
    p_kandidat_id: kandidatId,
  });
  if (error) throw error;
  if (data === "OK" || data === "OK_GANTI" || data === "OK_SAMA") {
    Cache.del("polling_hasil");
    Cache.del("polling_saya");
    return data;
  }
  throw new Error(data);
}

// Sakelar buka/tutup (site_content.polling_status, default BUKA)
async function cekStatusPolling() {
  try {
    const { data, error } = await supa
      .from("site_content")
      .select("nilai")
      .eq("kunci", "polling_status")
      .maybeSingle();
    if (error) throw error;
    return data ? String(data.nilai).trim().toUpperCase() : "BUKA";
  } catch (err) {
    console.error("Gagal baca status polling, default BUKA", err);
    return "BUKA";
  }
}

async function getPollingJudul() {
  try {
    const { data, error } = await supa
      .from("site_content")
      .select("nilai")
      .eq("kunci", "polling_judul")
      .maybeSingle();
    if (error) throw error;
    return data && data.nilai ? String(data.nilai) : "Polling Wakil Ketua OSIS";
  } catch {
    return "Polling Wakil Ketua OSIS";
  }
}

async function tambahPollingKandidat(userId, f) {
  const { data, error } = await supa.rpc("polling_kandidat_tambah", {
    p_user_id: userId,
    p_nomor: f.nomor ?? 1,
    p_nama: f.nama || "",
    p_kelas: f.kelas || "",
    p_foto: f.foto || "",
    p_visi: f.visi || "",
    p_misi: f.misi || "",
    p_order: f.order ?? 99,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("polling_kandidat");
  return data;
}

async function ubahPollingKandidat(userId, id, f) {
  const { data, error } = await supa.rpc("polling_kandidat_ubah", {
    p_user_id: userId,
    p_id: id,
    p_nomor: f.nomor ?? 1,
    p_nama: f.nama || "",
    p_kelas: f.kelas || "",
    p_foto: f.foto || "",
    p_visi: f.visi || "",
    p_misi: f.misi || "",
    p_order: f.order ?? 99,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("polling_kandidat");
}

async function hapusPollingKandidat(userId, id) {
  const { data, error } = await supa.rpc("polling_kandidat_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("polling_kandidat");
  Cache.del("polling_hasil");
}

async function setPollingStatus(userId, status) {
  const { data, error } = await supa.rpc("set_polling_status", {
    p_user_id: userId,
    p_status: status,
  });
  if (error) throw error;
  cekOk(data);
}

async function resetPollingSuara(userId) {
  const { data, error } = await supa.rpc("polling_reset", {
    p_user_id: userId,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("polling_hasil");
  Cache.del("polling_saya");
}

// =========================================================================
// PRESTASI - home (DB-driven, multi-foto, display_order)
// =========================================================================
async function getPrestasi(limit = 50, offset = 0) {
  try {
    const { data, error } = await supa
      .from("prestasi")
      .select("id, tag, caption, fotos, display_order, pengunggah, created_at")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    const rows = data || [];
    if (!offset) simpanListCache("prestasi", rows, rows.length < limit);
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const c = Cache.get("prestasi");
      if (Array.isArray(c)) return c.slice(0, limit);
    }
    throw err;
  }
}
async function buatPrestasi(userId, tag, caption, fotos, order = 99) {
  const { data, error } = await supa.rpc("buat_prestasi", {
    p_user_id: userId,
    p_tag: tag,
    p_caption: caption,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("prestasi");
  return data;
}
async function updatePrestasi(userId, id, tag, caption, fotos, order) {
  const { data, error } = await supa.rpc("update_prestasi", {
    p_user_id: userId,
    p_id: id,
    p_tag: tag,
    p_caption: caption,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("prestasi");
}
async function hapusPrestasi(userId, id) {
  const { data, error } = await supa.rpc("hapus_prestasi", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("prestasi");
}

// =========================================================================
// POSTER - feed foto + caption (arsip peringatan), 1 foto per poster
// =========================================================================
async function getPoster(limit = 50, offset = 0, angkatanId) {
  const tanpaFilter = angkatanId === undefined || angkatanId === null || !Number(angkatanId);
  try {
    const { data, error } = await DbScope.queryLintas((angId, skipAngCol) => {
      let q = supa
        .from("poster")
        .select("id, judul, caption, foto, created_by, pengunggah, created_at" + (skipAngCol ? "" : ", angkatan_id"))
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (!offset) simpanListCache("poster", rows, tanpaFilter && rows.length < limit);
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const fb = ambilLintasOffline("poster", angkatanId, limit);
      if (fb) return fb;
    }
    throw err;
  }
}
async function buatPoster(userId, judul, caption, foto, angkatanId) {
  const { data, error } = await supa.rpc("buat_poster", {
    p_user_id: userId,
    p_judul: judul,
    p_caption: caption,
    p_foto: foto,
    p_angkatan_id: DbScope.angkatanId(angkatanId),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("poster");
  return data;
}
async function updatePoster(userId, id, judul, caption, foto) {
  const { data, error } = await supa.rpc("update_poster", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_caption: caption,
    p_foto: foto,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("poster");
}
async function hapusPoster(userId, id) {
  const { data, error } = await supa.rpc("hapus_poster", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("poster");
}

// =========================================================================
// INFORMASI HARIAN - pengganti broadcast grup (/osis/informasi)
// Card shareable via ?id=. Kelola butuh hak "informasi".
// =========================================================================
const INFO_KOLOM = "id, judul, subjudul, kepada, pembuka, tanggal, jam, tempat, bawaan, penutup, created_by, pengunggah, created_at";
async function getInformasiList(limit = 50, offset = 0, angkatanId) {
  const tanpaFilter = angkatanId === undefined || angkatanId === null || !Number(angkatanId);
  try {
    const { data, error } = await DbScope.queryLintas((angId, skipAngCol) => {
      let q = supa
        .from("informasi")
        .select(INFO_KOLOM + (skipAngCol ? "" : ", angkatan_id"))
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (!offset) simpanListCache("informasi", rows, tanpaFilter && rows.length < limit);
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const fb = ambilLintasOffline("informasi", angkatanId, limit);
      if (fb) return fb;
    }
    throw err;
  }
}
async function getInformasi(id) {
  try {
    const { data, error } = await supa
      .from("informasi")
      .select(INFO_KOLOM + ", angkatan_id")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (data) Cache.set("info_item_" + id, data);
    return data || null;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("info_item_" + id);
      if (c) return c;
      const list = Cache.get("informasi");
      if (Array.isArray(list)) {
        const hit = list.find((x) => String(x && x.id) === String(id));
        if (hit) return hit;
      }
    }
    throw err;
  }
}
async function buatInformasi(userId, f) {
  const { data, error } = await supa.rpc("buat_informasi", {
    p_user_id: userId,
    p_judul: f.judul,
    p_subjudul: f.subjudul || "",
    p_kepada: f.kepada || "",
    p_pembuka: f.pembuka || "",
    p_tanggal: f.tanggal || "",
    p_jam: f.jam || "",
    p_tempat: f.tempat || "",
    p_bawaan: f.bawaan || "",
    p_penutup: f.penutup || "",
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("informasi");
  return data;
}
async function updateInformasi(userId, id, f) {
  const { data, error } = await supa.rpc("update_informasi", {
    p_user_id: userId,
    p_id: id,
    p_judul: f.judul,
    p_subjudul: f.subjudul ?? null,
    p_kepada: f.kepada ?? null,
    p_pembuka: f.pembuka ?? null,
    p_tanggal: f.tanggal ?? null,
    p_jam: f.jam ?? null,
    p_tempat: f.tempat ?? null,
    p_bawaan: f.bawaan ?? null,
    p_penutup: f.penutup ?? null,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("informasi");
}
async function hapusInformasi(userId, id) {
  const { data, error } = await supa.rpc("hapus_informasi", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("informasi");
}

// =========================================================================
// INFORMASI PUBLIK - pengumuman, info libur, acara untuk publik (view #/informasi di index)
// Baca bebas tanpa login. Tulis cuma lewat RPC (cek hak "informasi" / super admin).
// =========================================================================
const INFO_PUBLIK_KOLOM = "id, judul, kategori, slug, ringkasan, isi, tanggal_mulai, tanggal_selesai, waktu, lokasi, sasaran, link_lampiran, label_lampiran, is_pinned, pengunggah, created_by, created_at, updated_at";
async function getInformasiPublikList(limit = 50, offset = 0) {
  try {
    const { data, error } = await supa
      .from("informasi_publik")
      .select(INFO_PUBLIK_KOLOM)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    const rows = data || [];
    if (!offset) simpanListCache("informasi_publik", rows, rows.length < limit);
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const c = Cache.get("informasi_publik");
      if (Array.isArray(c)) return c.slice(0, limit);
    }
    throw err;
  }
}
async function getInformasiPublik(id) {
  const { data, error } = await supa
    .from("informasi_publik")
    .select(INFO_PUBLIK_KOLOM)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}
async function buatInformasiPublik(userId, f) {
  const { data, error } = await supa.rpc("buat_informasi_publik", {
    p_user_id: userId,
    p_judul: f.judul,
    p_kategori: f.kategori || "pengumuman",
    p_ringkasan: f.ringkasan || "",
    p_isi: f.isi || "",
    p_tanggal_mulai: f.tanggal_mulai || "",
    p_tanggal_selesai: f.tanggal_selesai || "",
    p_waktu: f.waktu || "",
    p_lokasi: f.lokasi || "",
    p_sasaran: f.sasaran || "",
    p_link_lampiran: f.link_lampiran || "",
    p_label_lampiran: f.label_lampiran || "",
    p_is_pinned: !!f.is_pinned,
    p_slug: f.slug || "",
  });
  if (error) throw error;
  cekId(data);
  Cache.del("informasi_publik");
  return data;
}
async function updateInformasiPublik(userId, id, f) {
  const { data, error } = await supa.rpc("update_informasi_publik", {
    p_user_id: userId,
    p_id: id,
    p_judul: f.judul,
    p_kategori: f.kategori ?? null,
    p_ringkasan: f.ringkasan ?? null,
    p_isi: f.isi ?? null,
    p_tanggal_mulai: f.tanggal_mulai ?? null,
    p_tanggal_selesai: f.tanggal_selesai ?? null,
    p_waktu: f.waktu ?? null,
    p_lokasi: f.lokasi ?? null,
    p_sasaran: f.sasaran ?? null,
    p_link_lampiran: f.link_lampiran ?? null,
    p_label_lampiran: f.label_lampiran ?? null,
    p_is_pinned: f.is_pinned ?? null,
    p_slug: f.slug ?? null,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("informasi_publik");
}
async function hapusInformasiPublik(userId, id) {
  const { data, error } = await supa.rpc("hapus_informasi_publik", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("informasi_publik");
}

// =========================================================================
// CHANGELOG DB-DRIVEN - halaman /changelog.html (publik) + internal-app /changelog (hak "changelog")
// Baca bebas tanpa login. Tulis cuma lewat RPC v2 (cek hak).
// =========================================================================
const CHANGELOG_KOLOM =
  "id, versi, tanggal, tipe, judul, deskripsi, komit, pesan, files, tambah, kurang, scope, tags, sorotan, created_at";
function _bersihCacheChangelog() {
  Cache.del("changelog");
  Cache.del("changelog:publik");
  Cache.del("changelog:internal");
}
async function getChangelogList(limit = 200, offset = 0, scopeFilter = null) {
  const ck = scopeFilter ? "changelog:" + scopeFilter : "changelog";
  try {
    let q = supa
      .from("changelog")
      .select(CHANGELOG_KOLOM)
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false });
    if (scopeFilter === "publik") q = q.in("scope", ["publik", "keduanya"]);
    else if (scopeFilter === "internal") q = q.in("scope", ["internal", "keduanya"]);
    const { data, error } = await q.range(offset, offset + limit - 1);
    if (error) throw error;
    const rows = (data || []).map((r) => ({
      version: r.versi,
      date: r.tanggal,
      type: r.tipe,
      scope: r.scope || "internal",
      tags: Array.isArray(r.tags) ? r.tags : [],
      sorotan: Array.isArray(r.sorotan) ? r.sorotan : [],
      commit: r.komit || "",
      message: r.pesan || "",
      title: r.judul || "",
      description: r.deskripsi || "",
      filesChanged: r.files || 0,
      insertions: r.tambah || 0,
      deletions: r.kurang || 0,
      _id: r.id,
    }));
    if (!offset) simpanListCache(ck, rows, rows.length < limit);
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const c = Cache.get(ck);
      if (Array.isArray(c)) return c.slice(0, limit);
    }
    throw err;
  }
}
async function buatChangelog(userId, f) {
  const { data, error } = await supa.rpc("buat_changelog_v2", {
    p_user_id: userId,
    p_versi: f.versi,
    p_tipe: f.tipe || "patch",
    p_judul: f.judul,
    p_deskripsi: f.deskripsi || "",
    p_komit: f.komit || "",
    p_pesan: f.pesan || "",
    p_files: f.filesChanged || 0,
    p_tambah: f.insertions || 0,
    p_kurang: f.deletions || 0,
    p_tanggal: f.date || null,
    p_scope: f.scope || "publik",
    p_tags: Array.isArray(f.tags) ? f.tags : [],
    p_sorotan: Array.isArray(f.sorotan) ? f.sorotan : [],
  });
  if (error) throw error;
  cekId(data);
  _bersihCacheChangelog();
  return data;
}
async function updateChangelog(userId, id, f) {
  const { data, error } = await supa.rpc("update_changelog_v2", {
    p_user_id: userId,
    p_id: id,
    p_tipe: f.type ?? null,
    p_judul: f.title ?? null,
    p_deskripsi: f.description ?? null,
    p_tanggal: f.date ?? null,
    p_scope: f.scope ?? null,
    p_tags: Array.isArray(f.tags) ? f.tags : null,
    p_sorotan: Array.isArray(f.sorotan) ? f.sorotan : null,
    p_komit: f.commit ?? null,
    p_pesan: f.message ?? null,
    p_files: typeof f.filesChanged === "number" ? f.filesChanged : null,
    p_tambah: typeof f.insertions === "number" ? f.insertions : null,
    p_kurang: typeof f.deletions === "number" ? f.deletions : null,
  });
  if (error) throw error;
  cekOk(data);
  _bersihCacheChangelog();
}
async function hapusChangelog(userId, id) {
  const { data, error } = await supa.rpc("hapus_changelog", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  _bersihCacheChangelog();
}

// =========================================================================
// KEGIATAN HOME - DB-driven (judul, deskripsi, badge, fotos jsonb, order)
// =========================================================================
async function getKegiatan(limit = 50, offset = 0) {
  try {
    const { data, error } = await supa
      .from("kegiatan")
      .select("id, judul, deskripsi, badge, fotos, display_order, pengunggah, created_at")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    const rows = data || [];
    if (!offset) simpanListCache("kegiatan", rows, rows.length < limit);
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const c = Cache.get("kegiatan");
      if (Array.isArray(c)) return c.slice(0, limit);
    }
    throw err;
  }
}
async function buatKegiatan(
  userId,
  judul,
  deskripsi,
  badge,
  fotos,
  order = 99,
) {
  const { data, error } = await supa.rpc("buat_kegiatan", {
    p_user_id: userId,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_badge: badge,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("kegiatan");
  return data;
}
async function updateKegiatan(
  userId,
  id,
  judul,
  deskripsi,
  badge,
  fotos,
  order,
) {
  const { data, error } = await supa.rpc("update_kegiatan", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_badge: badge,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("kegiatan");
}
async function hapusKegiatan(userId, id) {
  const { data, error } = await supa.rpc("hapus_kegiatan", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("kegiatan");
}

// =========================================================================
// ARSIP GALERI - tabel sendiri (struktur persis kegiatan), pagination
// =========================================================================
async function getArsipCount() {
  try {
    const { count, error } = await supa
      .from("arsip")
      .select("id", { count: "exact", head: true });
    if (error) throw error;
    const n = count || 0;
    Cache.set("arsip_count", n);
    return n;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("arsip");
      if (Array.isArray(c)) return c.length;
    }
    throw err;
  }
}
async function getArsipPage(page = 1, perPage = 6) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const n = Math.min(24, Math.max(1, parseInt(perPage, 10) || 6));
  const from = (p - 1) * n;
  const to = from + n - 1;
  try {
    // Saat halaman 1 dimuat online, ambil minimal 15 item buat stok cache offline,
    // lalu kembalikan sesuai ukuran halaman yang diminta pemanggil.
    const toFetch = p === 1 ? Math.max(to, BATAS_CACHE_RINGKAS - 1) : to;
    const { data, error } = await supa
      .from("arsip")
      .select("id, judul, deskripsi, badge, fotos, display_order, pengunggah, created_at")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false })
      .range(from, toFetch);
    if (error) throw error;
    const rows = data || [];
    if (p === 1) {
      Cache.set("arsip", rows);
      return rows.slice(0, n);
    }
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("arsip");
      if (Array.isArray(c)) return c.slice(from, from + n);
    }
    throw err;
  }
}
// Ruang khusus pelantikan: tabel sendiri (pelantikan), baca via RPC bertanda.
// Hanya owner (bisa 'kegiatan') + yang sudah disetujui. Tulis khusus owner.
async function authIdSaya() {
  try {
    const r = await supa.auth.getSession();
    const id = r && r.data && r.data.session && r.data.session.user && r.data.session.user.id;
    if (id) return id;
  } catch {}
  try {
    const u = typeof OsisAuth !== "undefined" && OsisAuth.getUser ? OsisAuth.getUser() : null;
    if (u && u.auth_id) return u.auth_id;
  } catch {}
  return null;
}
async function statusAksesPelantikan() {
  const authId = await authIdSaya();
  if (!authId) return "butuh_login";
  const kunci = "pelantikan_status_" + authId;
  try {
    const { data, error } = await supa.rpc("status_akses_pelantikan", { p_auth_id: authId });
    if (error) throw error;
    const st = String(data || "belum");
    Cache.set(kunci, st);
    return st;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get(kunci);
      if (c) return String(c);
    }
    throw err;
  }
}
async function mintaAksesPelantikan(alasan) {
  const authId = await authIdSaya();
  if (!authId) throw new Error("Login dulu yaa.");
  const { data, error } = await supa.rpc("minta_akses_pelantikan", { p_auth_id: authId, p_alasan: alasan || "" });
  if (error) throw error;
  return String(data || "");
}
async function daftarMintaPelantikan(userId) {
  const { data, error } = await supa.rpc("daftar_minta_pelantikan", { p_user_id: userId });
  if (error) throw error;
  return data || [];
}
async function putusMintaPelantikan(userId, mintaId, setuju) {
  const { data, error } = await supa.rpc("putus_minta_pelantikan", {
    p_user_id: userId, p_minta_id: mintaId, p_setuju: !!setuju,
  });
  if (error) throw error;
  if (data !== "OK") throw new Error(data === "ERR_NO_AUTH" ? "Kamu tidak punya kendali atas halaman ini." : String(data));
  return data;
}
async function getPelantikan(page = 1, perPage = 6) {
  const authId = await authIdSaya();
  if (!authId) throw new Error("ERR_LOGIN");
  const p = Math.max(1, parseInt(page, 10) || 1);
  const n = Math.max(1, parseInt(perPage, 10) || 6);
  try {
    const reqPer = p === 1 ? Math.max(n, BATAS_CACHE_RINGKAS) : n;
    const { data, error } = await supa.rpc("get_pelantikan", {
      p_auth_id: authId, p_page: p, p_per: reqPer,
    });
    if (error) throw error;
    const allRows = (data && data.rows) || [];
    const total = (data && data.total) || 0;
    if (p === 1) Cache.set("pelantikan", allRows);
    return { total, rows: p === 1 ? allRows.slice(0, n) : allRows };
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("pelantikan");
      if (Array.isArray(c)) {
        const from = (p - 1) * n;
        return { total: c.length, rows: c.slice(from, from + n) };
      }
    }
    throw err;
  }
}
async function buatPelantikan(userId, judul, deskripsi, badge, fotos, order = 99) {
  const { data, error } = await supa.rpc("buat_pelantikan", {
    p_user_id: userId, p_judul: judul, p_deskripsi: deskripsi,
    p_badge: badge, p_fotos: fotos, p_display_order: order,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("pelantikan");
  return data;
}
async function updatePelantikan(userId, id, judul, deskripsi, badge, fotos, order) {
  const { data, error } = await supa.rpc("update_pelantikan", {
    p_user_id: userId, p_id: id, p_judul: judul, p_deskripsi: deskripsi,
    p_badge: badge, p_fotos: fotos, p_display_order: order,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("pelantikan");
}
async function hapusPelantikan(userId, id) {
  const { data, error } = await supa.rpc("hapus_pelantikan", {
    p_user_id: userId, p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("pelantikan");
}
// Order global terkecil — buat insert baru selalu paling atas (0 itu valid)
async function getArsipMinOrder() {
  const { data, error } = await supa
    .from("arsip")
    .select("display_order")
    .order("display_order", { ascending: true })
    .limit(1);
  if (error) throw error;
  const o = parseInt(data && data[0] && data[0].display_order, 10);
  return Number.isFinite(o) ? o : 99;
}
async function buatArsip(
  userId,
  judul,
  deskripsi,
  badge,
  fotos,
  order = 99,
) {
  const { data, error } = await supa.rpc("buat_arsip", {
    p_user_id: userId,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_badge: badge,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("arsip");
  return data;
}
async function updateArsip(
  userId,
  id,
  judul,
  deskripsi,
  badge,
  fotos,
  order,
) {
  const { data, error } = await supa.rpc("update_arsip", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_badge: badge,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("arsip");
}
async function hapusArsip(userId, id) {
  const { data, error } = await supa.rpc("hapus_arsip", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("arsip");
}

// =========================================================================
// NOTULENSI RAPAT - DB-driven (halaman osis/notulensi)
// =========================================================================
async function getNotulensi(limit, offset, angkatanId) {
  const tanpaFilter = angkatanId === undefined || angkatanId === null || !Number(angkatanId);
  try {
    const { data, error } = await DbScope.queryLintas((angId, skipAngCol) => {
      let q = supa
        .from("rapat_notulensi")
        .select(
          "id, judul, tanggal, waktu_mulai, waktu_selesai, lokasi, divisi, pimpinan, notulis, peserta, agenda_topik, isi_pembahasan, keputusan, tindak_lanjut, lampiran, status, pengunggah, created_at" + (skipAngCol ? "" : ", angkatan_id"),
        )
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false });
      if (angId) q = q.eq("angkatan_id", angId);
      return terapkanRange(q, limit, offset);
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (!offset) simpanListCache("notulensi", rows, tanpaFilter && (!limit || rows.length < limit));
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const fb = ambilLintasOffline("notulensi", angkatanId, limit);
      if (fb) return fb;
    }
    throw err;
  }
}
async function getNotulensiSatu(id) {
  try {
    const { data, error } = await supa
      .from("rapat_notulensi")
      .select(
        "id, judul, tanggal, waktu_mulai, waktu_selesai, lokasi, divisi, pimpinan, notulis, peserta, agenda_topik, isi_pembahasan, keputusan, tindak_lanjut, lampiran, status, pengunggah, created_at, angkatan_id",
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (data) Cache.set("notulensi_item_" + id, data);
    return data || null;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("notulensi_item_" + id);
      if (c) return c;
      const list = Cache.get("notulensi");
      if (Array.isArray(list)) {
        const hit = list.find((x) => String(x && x.id) === String(id));
        if (hit) return hit;
      }
    }
    throw err;
  }
}
async function buatNotulensi(userId, f) {
  const { data, error } = await supa.rpc("buat_notulensi", {
    p_user_id: userId,
    p_judul: f.judul,
    p_tanggal: f.tanggal,
    p_waktu_mulai: f.waktu_mulai,
    p_waktu_selesai: f.waktu_selesai,
    p_lokasi: f.lokasi,
    p_divisi: f.divisi,
    p_pimpinan: f.pimpinan,
    p_notulis: f.notulis,
    p_peserta: f.peserta,
    p_agenda_topik: f.agenda_topik,
    p_isi_pembahasan: f.isi_pembahasan,
    p_keputusan: f.keputusan,
    p_tindak_lanjut: f.tindak_lanjut,
    p_lampiran: f.lampiran,
    p_status: f.status,
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("notulensi");
  return data;
}
async function updateNotulensi(userId, id, f) {
  const { data, error } = await supa.rpc("update_notulensi", {
    p_user_id: userId,
    p_id: id,
    p_judul: f.judul,
    p_tanggal: f.tanggal,
    p_waktu_mulai: f.waktu_mulai,
    p_waktu_selesai: f.waktu_selesai,
    p_lokasi: f.lokasi,
    p_divisi: f.divisi,
    p_pimpinan: f.pimpinan,
    p_notulis: f.notulis,
    p_peserta: f.peserta,
    p_agenda_topik: f.agenda_topik,
    p_isi_pembahasan: f.isi_pembahasan,
    p_keputusan: f.keputusan,
    p_tindak_lanjut: f.tindak_lanjut,
    p_lampiran: f.lampiran,
    p_status: f.status,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("notulensi");
}
async function hapusNotulensi(userId, id) {
  const { data, error } = await supa.rpc("hapus_notulensi", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("notulensi");
}

// =========================================================================
// PROGRAM KERJA - DB-driven (halaman osis/proker)
// =========================================================================
async function getProker() {
  const { data, error } = await supa
    .from("proker")
    .select(
      "id, nama, deskripsi, divisi, pj, periode, tgl_mulai, tgl_selesai, lokasi, target_peserta, status, progress, catatan, agenda_ids, tugas, evaluasi_hasil, evaluasi_kendala, evaluasi_solusi, evaluasi_lanjut, dokumentasi, pengunggah, created_at",
    )
    .order("periode", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}
async function buatProker(userId, f) {
  const { data, error } = await supa.rpc("buat_proker", {
    p_user_id: userId,
    p_nama: f.nama,
    p_deskripsi: f.deskripsi,
    p_divisi: f.divisi,
    p_pj: f.pj,
    p_periode: f.periode,
    p_tgl_mulai: f.tgl_mulai,
    p_tgl_selesai: f.tgl_selesai,
    p_lokasi: f.lokasi,
    p_target_peserta: f.target_peserta,
    p_status: f.status,
    p_progress: f.progress,
    p_catatan: f.catatan,
    p_agenda_ids: f.agenda_ids,
    p_tugas: f.tugas,
    p_evaluasi_hasil: f.evaluasi_hasil,
    p_evaluasi_kendala: f.evaluasi_kendala,
    p_evaluasi_solusi: f.evaluasi_solusi,
    p_evaluasi_lanjut: f.evaluasi_lanjut,
    p_dokumentasi: f.dokumentasi,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("proker");
  return data;
}
async function updateProker(userId, id, f) {
  const { data, error } = await supa.rpc("update_proker", {
    p_user_id: userId,
    p_id: id,
    p_nama: f.nama,
    p_deskripsi: f.deskripsi,
    p_divisi: f.divisi,
    p_pj: f.pj,
    p_periode: f.periode,
    p_tgl_mulai: f.tgl_mulai,
    p_tgl_selesai: f.tgl_selesai,
    p_lokasi: f.lokasi,
    p_target_peserta: f.target_peserta,
    p_status: f.status,
    p_progress: f.progress,
    p_catatan: f.catatan,
    p_agenda_ids: f.agenda_ids,
    p_tugas: f.tugas,
    p_evaluasi_hasil: f.evaluasi_hasil,
    p_evaluasi_kendala: f.evaluasi_kendala,
    p_evaluasi_solusi: f.evaluasi_solusi,
    p_evaluasi_lanjut: f.evaluasi_lanjut,
    p_dokumentasi: f.dokumentasi,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("proker");
}
async function hapusProker(userId, id) {
  const { data, error } = await supa.rpc("hapus_proker", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("proker");
}

// =========================================================================
// PROGRAM OSIS — Tahunan & Bulanan (halaman osis/program)
// =========================================================================
async function getProgram(angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  try {
    const { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("program")
        .select("id, sekbid_id, nama, tipe, deskripsi, pj, tgl_mulai, tgl_selesai, lokasi, target_peserta, status, progress, catatan, pengunggah, created_at" + (angId ? ", angkatan_id" : ""))
        .order("created_at", { ascending: false });
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (defaultAng) Cache.set("program", rows);
    return rows;
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get("program");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

async function buatProgram(userId, f) {
  const { data, error } = await supa.rpc("buat_program", {
    p_user_id: userId,
    p_sekbid_id: f.sekbid_id,
    p_tipe: f.tipe,
    p_nama: f.nama,
    p_deskripsi: f.deskripsi,
    p_pj: f.pj,
    p_tgl_mulai: f.tgl_mulai,
    p_tgl_selesai: f.tgl_selesai,
    p_lokasi: f.lokasi,
    p_target_peserta: f.target_peserta,
    p_status: f.status,
    p_progress: f.progress,
    p_catatan: f.catatan,
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("program");
  return data;
}

async function updateProgram(userId, id, f) {
  const { data, error } = await supa.rpc("update_program", {
    p_user_id: userId,
    p_id: id,
    p_sekbid_id: f.sekbid_id,
    p_tipe: f.tipe,
    p_nama: f.nama,
    p_deskripsi: f.deskripsi,
    p_pj: f.pj,
    p_tgl_mulai: f.tgl_mulai,
    p_tgl_selesai: f.tgl_selesai,
    p_lokasi: f.lokasi,
    p_target_peserta: f.target_peserta,
    p_status: f.status,
    p_progress: f.progress,
    p_catatan: f.catatan
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("program");
}

async function hapusProgram(userId, id) {
  const { data, error } = await supa.rpc("hapus_program", {
    p_user_id: userId,
    p_id: id
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("program");
}

// =========================================================================
// KALENDER INTERNAL OSIS — Jadwal & Pengingat (halaman osis/kalender)
// =========================================================================
async function getKalender(angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  try {
    const { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("osis_kalender")
        .select(
          "id, sekbid_id, program_id, agenda_id, judul, kategori, deskripsi, tanggal, tgl_selesai, jam_mulai, jam_selesai, lokasi, pengingat, selesai, pengunggah, created_at" +
            (angId ? ", angkatan_id" : ""),
        )
        .order("tanggal", { ascending: true })
        .order("id", { ascending: true });
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (defaultAng) Cache.set("kalender", rows);
    return rows;
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get("kalender");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

async function buatKalender(userId, f) {
  const { data, error } = await supa.rpc("buat_kalender", {
    p_user_id: userId,
    p_sekbid_id: f.sekbid_id || null,
    p_program_id: f.program_id || null,
    p_judul: f.judul,
    p_kategori: f.kategori || "rapat",
    p_deskripsi: f.deskripsi || "",
    p_tanggal: f.tanggal,
    p_tgl_selesai: f.tgl_selesai || null,
    p_jam_mulai: f.jam_mulai || "",
    p_jam_selesai: f.jam_selesai || "",
    p_lokasi: f.lokasi || "",
    p_pengingat: f.pengingat || "hari_h",
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("kalender");
  return data;
}

async function updateKalender(userId, id, f) {
  const { data, error } = await supa.rpc("update_kalender", {
    p_user_id: userId,
    p_id: id,
    p_sekbid_id: f.sekbid_id || null,
    p_program_id: f.program_id || null,
    p_judul: f.judul,
    p_kategori: f.kategori || "rapat",
    p_deskripsi: f.deskripsi || "",
    p_tanggal: f.tanggal,
    p_tgl_selesai: f.tgl_selesai || null,
    p_jam_mulai: f.jam_mulai || "",
    p_jam_selesai: f.jam_selesai || "",
    p_lokasi: f.lokasi || "",
    p_pengingat: f.pengingat || "hari_h",
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("kalender");
}

async function setKalenderSelesai(userId, id, selesai) {
  const { data, error } = await supa.rpc("set_kalender_selesai", {
    p_user_id: userId,
    p_id: id,
    p_selesai: !!selesai,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("kalender");
}

async function tautkanKalenderAgenda(userId, id, agendaId) {
  const { data, error } = await supa.rpc("tautkan_kalender_agenda", {
    p_user_id: userId,
    p_id: id,
    p_agenda_id: agendaId || null,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("kalender");
}

async function hapusKalender(userId, id) {
  const { data, error } = await supa.rpc("hapus_kalender", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("kalender");
}

// =========================================================================
// DOKUMEN OSIS - DB-driven (halaman osis/dokumen)
// =========================================================================
async function getDokumen(limit, offset, angkatanId) {
  const tanpaFilter = angkatanId === undefined || angkatanId === null || !Number(angkatanId);
  try {
    const { data, error } = await DbScope.queryLintas((angId, skipAngCol) => {
      let q = supa
        .from("osis_dokumen")
        .select(
          "id, nama, kategori, tahun, divisi, deskripsi, file_path, file_type, mime, ukuran_bytes, pengunggah, created_by, created_at" + (skipAngCol ? "" : ", angkatan_id"),
        )
        .order("created_at", { ascending: false });
      if (angId) q = q.eq("angkatan_id", angId);
      return terapkanRange(q, limit, offset);
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (!offset) simpanListCache("dokumen", rows, tanpaFilter && (!limit || rows.length < limit));
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const fb = ambilLintasOffline("dokumen", angkatanId, limit);
      if (fb) return fb;
    }
    throw err;
  }
}
async function buatDokumen(userId, f) {
  const { data, error } = await supa.rpc("buat_dokumen", {
    p_user_id: userId,
    p_nama: f.nama,
    p_kategori: f.kategori,
    p_tahun: f.tahun,
    p_divisi: f.divisi,
    p_deskripsi: f.deskripsi,
    p_file_path: f.file_path,
    p_file_type: f.file_type,
    p_mime: f.mime,
    p_ukuran_bytes: f.ukuran_bytes,
    p_pengunggah: f.pengunggah,
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("dokumen");
  return data;
}
async function updateDokumen(userId, id, f) {
  const { data, error } = await supa.rpc("update_dokumen", {
    p_user_id: userId,
    p_id: id,
    p_nama: f.nama,
    p_kategori: f.kategori,
    p_tahun: f.tahun,
    p_divisi: f.divisi,
    p_deskripsi: f.deskripsi,
    p_file_path: f.file_path,
    p_file_type: f.file_type,
    p_mime: f.mime,
    p_ukuran_bytes: f.ukuran_bytes,
    p_pengunggah: f.pengunggah,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("dokumen");
}
async function hapusDokumen(userId, id) {
  const { data, error } = await supa.rpc("hapus_dokumen", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("dokumen");
}

// =========================================================================
// TASK - DB-driven (halaman osis/task, kanban)
// =========================================================================
async function getTask() {
  const { data, error } = await supa
    .from("osis_task")
    .select(
      "id, judul, deskripsi, pic, divisi, priority, deadline, status, proker_id, agenda_id, catatan, created_by, pengunggah, created_at, updated_at",
    )
    .order("deadline", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}
async function buatTask(userId, f) {
  const { data, error } = await supa.rpc("buat_task", {
    p_user_id: userId,
    p_judul: f.judul,
    p_deskripsi: f.deskripsi,
    p_pic: f.pic,
    p_divisi: f.divisi,
    p_priority: f.priority,
    p_deadline: f.deadline,
    p_status: f.status,
    p_proker_id: f.proker_id,
    p_agenda_id: f.agenda_id,
    p_catatan: f.catatan,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("task");
  return data;
}
async function updateTask(userId, id, f) {
  const { data, error } = await supa.rpc("update_task", {
    p_user_id: userId,
    p_id: id,
    p_judul: f.judul,
    p_deskripsi: f.deskripsi,
    p_pic: f.pic,
    p_divisi: f.divisi,
    p_priority: f.priority,
    p_deadline: f.deadline,
    p_status: f.status,
    p_proker_id: f.proker_id,
    p_agenda_id: f.agenda_id,
    p_catatan: f.catatan,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("task");
}
async function pindahTask(userId, id, status) {
  const { data, error } = await supa.rpc("pindah_task", {
    p_user_id: userId,
    p_id: id,
    p_status: status,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("task");
}
async function hapusTask(userId, id) {
  const { data, error } = await supa.rpc("hapus_task", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("task");
}

// =========================================================================
// KEUANGAN - DB-driven (halaman osis/keuangan, kas + saldo awal)
// =========================================================================
async function getKas(limit, offset, scope) {
  const s = scope || {};
  const scopeUtuh = !s.tahun && !s.jenis && !s.kategori && !s.divisi && !s.q &&
    (s.angkatan_id === undefined || s.angkatan_id === null || Number(s.angkatan_id) === Number(DbScope.angkatanId()));
  const baseCols = "id, jenis, tanggal, keterangan, kategori, nominal, divisi, pic, proker_id, catatan, bukti_path, created_by, pengunggah, created_at, updated_at";
  const selects = [baseCols + ", uang_kas_setoran_id", baseCols];
  let lastErr = null;
  try {
    for (const colSet of selects) {
      const { data, error } = await DbScope.queryAngkatan((angId) => {
        let q = supa
          .from("osis_kas")
          .select(colSet + (angId ? ", angkatan_id" : ""))
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false });
        if (angId) q = q.eq("angkatan_id", angId);
        // Scope = filter aktif halaman (tahun/jenis/kategori/divisi/cari) biar
        // halaman per halaman isinya pas, bukan global yang kesaring jadi kosong.
        if (s.tahun) { q = q.gte("tanggal", s.tahun + "-01-01").lt("tanggal", (parseInt(s.tahun, 10) + 1) + "-01-01"); }
        if (s.jenis) q = q.eq("jenis", s.jenis);
        if (s.kategori) q = q.eq("kategori", s.kategori);
        if (s.divisi) q = q.eq("divisi", s.divisi);
        if (s.q) {
          const k = String(s.q).replace(/[%_,()"']/g, "").slice(0, 60);
          if (k) q = q.or(`keterangan.ilike.*${k}*,catatan.ilike.*${k}*,pic.ilike.*${k}*`);
        }
        return terapkanRange(q, limit, offset);
      }, s.angkatan_id);
      if (!error) {
        const rows = data || [];
        if (scopeUtuh && !offset) simpanListCache("kas", rows, !limit || rows.length < limit);
        return rows;
      }
      lastErr = error;
      if (!String(error.message || "").match(/uang_kas_setoran_id|column/i)) break;
    }
    throw lastErr || new Error("Gagal memuat transaksi.");
  } catch (err) {
    if (scopeUtuh && !offset && adalahOfflineErr(err)) {
      const c = Cache.get("kas");
      if (Array.isArray(c)) return limit ? c.slice(0, limit) : c;
    }
    throw err;
  }
}
// Angka halaman keuangan dari server (1 panggilan): total + rekap + opsi.
// RPC belum ada (migrasi belum di-run) -> null, frontend fallback hitung lokal.
async function osisKasRingkas(userId, scope) {
  const s = scope || {};
  const scopeUtuh = !s.tahun && !s.jenis && !s.kategori && !s.divisi && !s.q &&
    (s.angkatan_id === undefined || s.angkatan_id === null || Number(s.angkatan_id) === Number(DbScope.angkatanId()));
  try {
    const nul = (v) => { v = String(v == null ? "" : v).trim(); return v ? v : null; };
    const { data, error } = await supa.rpc("osis_kas_ringkas", {
      p_user_id: userId, p_tahun: nul(s.tahun), p_jenis: nul(s.jenis),
      p_kategori: nul(s.kategori), p_divisi: nul(s.divisi), p_q: nul(s.q),
      p_angkatan_id: DbScope.angkatanId(s.angkatan_id),
    });
    if (error) throw error;
    if (!data || data.error) throw new Error((data && data.error) || "ERR_RINGKAS");
    if (scopeUtuh) Cache.set("kas_ringkas", data);
    return data;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) return null;
    if (scopeUtuh && adalahOfflineErr(err)) {
      const c = Cache.get("kas_ringkas");
      if (c) return c;
      return null;
    }
    throw err;
  }
}
// Angka statistik agenda dari server. Sama: null bila RPC belum ada.
async function sekbidAgendaRingkas(userId, sekbidId, nama, angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  const kunci = "agenda_ringkas_" + (sekbidId || "all") + "_" + (nama || "");
  try {
    const { data, error } = await supa.rpc("sekbid_agenda_ringkas", {
      p_user_id: userId, p_sekbid_id: sekbidId || null, p_nama: nama || null,
      p_angkatan_id: DbScope.angkatanId(angkatanId),
    });
    if (error) throw error;
    if (!data || data.error) throw new Error((data && data.error) || "ERR_RINGKAS");
    if (defaultAng) Cache.set(kunci, data);
    return data;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) return null;
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get(kunci);
      if (c) return c;
      return null;
    }
    throw err;
  }
}
async function getSaldoAwal(angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  try {
    const { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("osis_saldo_awal")
        .select("periode, nominal" + (angId ? ", angkatan_id" : ""));
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (defaultAng) Cache.set("saldo_awal", rows);
    return rows;
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get("saldo_awal");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}
async function buatKas(userId, f) {
  const { data, error } = await supa.rpc("buat_kas", {
    p_user_id: userId,
    p_jenis: f.jenis,
    p_tanggal: f.tanggal,
    p_keterangan: f.keterangan,
    p_kategori: f.kategori,
    p_nominal: f.nominal,
    p_divisi: f.divisi,
    p_pic: f.pic,
    p_proker_id: f.proker_id,
    p_agenda_id: f.agenda_id ?? null,
    p_catatan: f.catatan,
    p_bukti_path: f.bukti_path,
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("kas");
  return data;
}
async function updateKas(userId, id, f) {
  const { data, error } = await supa.rpc("update_kas", {
    p_user_id: userId,
    p_id: id,
    p_jenis: f.jenis,
    p_tanggal: f.tanggal,
    p_keterangan: f.keterangan,
    p_kategori: f.kategori,
    p_nominal: f.nominal,
    p_divisi: f.divisi,
    p_pic: f.pic,
    p_proker_id: f.proker_id,
    p_agenda_id: f.agenda_id ?? null,
    p_catatan: f.catatan,
    p_bukti_path: f.bukti_path,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("kas");
}
async function hapusKas(userId, id) {
  const { data, error } = await supa.rpc("hapus_kas", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("kas");
}
async function setSaldoAwal(userId, periode, nominal, angkatanId) {
  const { data, error } = await supa.rpc("set_saldo_awal", {
    p_user_id: userId,
    p_periode: periode,
    p_nominal: nominal,
    p_angkatan_id: DbScope.angkatanId(angkatanId),
  });
  if (error) throw error;
  cekOk(data);
}

// =========================================================================
// ABSENSI PENGURUS - izin/sakit/alpha + hadir per tanggal (halaman osis/absensi)
// Nama diketik manual (hadir memakai nama dari tabel anggota). Tulis via RPC
// (cek osis_users + UNIQUE tanggal+lower(nama) anti dobel/bentrok).
// =========================================================================
async function _getAbsensiTabel(tableName, cacheKey, errLabel, angkatanId, cekBelumMigrasi = false) {
  const tanpaFilter = angkatanId === undefined || angkatanId === null || !Number(angkatanId);
  const selects = [
    "id, tanggal, nama, status, alasan, kegiatan, created_by, pengunggah, created_at, updated_at",
    "id, tanggal, nama, status, alasan, created_by, pengunggah, created_at, updated_at",
  ];
  let lastErr = null;
  try {
    for (const sel of selects) {
      const { data, error } = await DbScope.queryLintas((angId, skipAngCol) => {
        let q = supa
          .from(tableName)
          .select(sel + (skipAngCol ? "" : ", angkatan_id"))
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false });
        if (angId) q = q.eq("angkatan_id", angId);
        return q;
      }, angkatanId);
      if (!error) {
        const rows = (data || []).map((r) => ({
          ...r,
          kegiatan: r.kegiatan ?? "",
        }));
        if (tanpaFilter) Cache.set(cacheKey, rows);
        else simpanListCache(cacheKey, rows, false);
        return rows;
      }
      if (cekBelumMigrasi && /does not exist|schema cache|42P01|PGRST205/i.test(String(error.message || "") + " " + String(error.code || ""))) {
        const kosong = [];
        kosong._belumMigrasi = true;
        return kosong;
      }
      lastErr = error;
      if (!String(error.message || "").match(/column/i)) break;
    }
    throw lastErr || new Error("Gagal memuat " + errLabel + ".");
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const fb = ambilLintasOffline(cacheKey, angkatanId);
      if (fb) return fb;
    }
    throw err;
  }
}
async function getAbsensi(angkatanId) {
  return _getAbsensiTabel("osis_absensi", "absensi", "absensi", angkatanId, false);
}
async function buatAbsensi(userId, f) {
  const payload = {
    p_user_id: userId,
    p_tanggal: f.tanggal,
    p_nama: f.nama,
    p_status: f.status,
    p_alasan: f.alasan,
    p_kegiatan: f.kegiatan || "",
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  };
  let { data, error } = await supa.rpc("buat_absensi", payload);
  // Fallback: function lama belum di-run di Supabase — ulangi tanpa p_angkatan_id / p_kegiatan
  if (
    error &&
    String(error.message || "").match(/p_kegiatan|p_angkatan_id|function|signature|argument/i)
  ) {
    const fb = await supa.rpc("buat_absensi", {
      p_user_id: payload.p_user_id,
      p_tanggal: payload.p_tanggal,
      p_nama: payload.p_nama,
      p_status: payload.p_status,
      p_alasan: payload.p_alasan,
    });
    data = fb.data;
    error = fb.error;
  }
  if (error) throw error;
  cekId(data);
  Cache.del("absensi");
  return data;
}
async function updateAbsensi(userId, id, f) {
  const payload = {
    p_user_id: userId,
    p_id: id,
    p_tanggal: f.tanggal,
    p_nama: f.nama,
    p_status: f.status,
    p_alasan: f.alasan,
    p_kegiatan: f.kegiatan || "",
  };
  let { data, error } = await supa.rpc("update_absensi", payload);
  if (
    error &&
    String(error.message || "").match(/p_kegiatan|function|signature|argument/i)
  ) {
    const fb = await supa.rpc("update_absensi", {
      p_user_id: payload.p_user_id,
      p_id: payload.p_id,
      p_tanggal: payload.p_tanggal,
      p_nama: payload.p_nama,
      p_status: payload.p_status,
      p_alasan: payload.p_alasan,
    });
    data = fb.data;
    error = fb.error;
  }
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi");
}
async function hapusAbsensi(userId, id) {
  const { data, error } = await supa.rpc("hapus_absensi", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi");
}

// =========================================================================
// ABSENSI KEGIATAN PENGURUS (osis/absensi-kegiatan)
// Tabel & RPC identik osis_absensi rutin, terpisah agar riwayat tidak campur.
// Lihat database/migrations/migrasi-absensi-kegiatan.sql.
// =========================================================================
async function getAbsensiKegiatan(angkatanId) {
  return _getAbsensiTabel("osis_absensi_kegiatan", "absensi_kegiatan", "absensi kegiatan", angkatanId, true);
}
async function buatAbsensiKegiatan(userId, f) {
  const { data, error } = await supa.rpc("buat_absensi_kegiatan", {
    p_user_id: userId,
    p_tanggal: f.tanggal,
    p_nama: f.nama,
    p_status: f.status,
    p_alasan: f.alasan,
    p_kegiatan: f.kegiatan || "",
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("absensi_kegiatan");
  return data;
}
async function updateAbsensiKegiatan(userId, id, f) {
  const { data, error } = await supa.rpc("update_absensi_kegiatan", {
    p_user_id: userId,
    p_id: id,
    p_tanggal: f.tanggal,
    p_nama: f.nama,
    p_status: f.status,
    p_alasan: f.alasan,
    p_kegiatan: f.kegiatan || "",
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi_kegiatan");
}
async function hapusAbsensiKegiatan(userId, id) {
  const { data, error } = await supa.rpc("hapus_absensi_kegiatan", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi_kegiatan");
}
async function getAbsensiConfig(angkatanId) {
  const angId = DbScope.angkatanId(angkatanId);
  if (!angId) return null;
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angId) === Number(DbScope.angkatanId());
  try {
    const { data, error } = await supa
      .from("osis_absensi_config")
      .select("angkatan_id, tahun_aktif, tahun_default, updated_by, updated_at")
      .eq("angkatan_id", angId)
      .maybeSingle();
    if (error) {
      // Tabel migrasi mungkin belum di-run — fallback null biar halaman tetap jalan
      if (/does not exist|schema cache|42P01|PGRST205/i.test(String(error.message || "") + " " + String(error.code || ""))) {
        return null;
      }
      throw error;
    }
    if (defaultAng && data) Cache.set("absensi_config", data);
    return data || null;
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get("absensi_config");
      if (c) return c;
    }
    throw err;
  }
}
async function simpanAbsensiConfig(userId, f = {}) {
  const payload = {
    p_user_id: userId,
    p_tahun_aktif: Array.isArray(f.tahun_aktif) ? f.tahun_aktif : [],
    p_tahun_default: (f.tahun_default != null && f.tahun_default !== "") ? parseInt(f.tahun_default, 10) : null,
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
    p_periode_aktif: Array.isArray(f.periode_aktif) ? f.periode_aktif : null,
    p_tambah_tahun: Array.isArray(f.tambah_tahun) ? f.tambah_tahun : [],
  };
  const { data, error } = await supa.rpc("simpan_absensi_config", payload);
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi_config");
  Cache.del("periode");
  return data;
}

// =========================================================================
// ABSENSI KHUSUS PANITIA ACARA (osis/absensi-panitia)
// Lihat database/migrations/migrasi-absensi-panitia.sql.
// =========================================================================
async function getAbsensiAcara(angkatanId) {
  const angId = DbScope.angkatanId(angkatanId);
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angId) === Number(DbScope.angkatanId());
  try {
    let q = supa
      .from("osis_absensi_acara")
      .select("id, angkatan_id, nama_acara, tanggal, lokasi, catatan, created_by, pengunggah, created_at, updated_at")
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false });
    if (angId) q = q.eq("angkatan_id", angId);
    const { data, error } = await q;
    if (error) {
      if (/does not exist|schema cache|42P01|PGRST205/i.test(String(error.message || "") + " " + String(error.code || ""))) {
        const kosong = [];
        kosong._belumMigrasi = true;
        return kosong;
      }
      throw error;
    }
    const rows = data || [];
    if (defaultAng) Cache.set("absensi_acara", rows);
    return rows;
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get("absensi_acara");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

async function getAbsensiPanitia(angkatanId, acaraId) {
  const angId = DbScope.angkatanId(angkatanId);
  const tanpaAcara = !acaraId;
  const defaultAng = tanpaAcara && (angkatanId === undefined || angkatanId === null || Number(angId) === Number(DbScope.angkatanId()));
  try {
    let q = supa
      .from("osis_absensi_panitia")
      .select("id, acara_id, angkatan_id, nama, tahun, sie, urutan, status, alasan, checked_by, checked_at, created_at, updated_at")
      .order("acara_id", { ascending: false })
      .order("urutan", { ascending: true })
      .order("id", { ascending: true });
    if (acaraId) q = q.eq("acara_id", acaraId);
    else if (angId) q = q.eq("angkatan_id", angId);
    const { data, error } = await q;
    if (error) {
      if (/does not exist|schema cache|42P01|PGRST205/i.test(String(error.message || "") + " " + String(error.code || ""))) {
        const kosong = [];
        kosong._belumMigrasi = true;
        return kosong;
      }
      throw error;
    }
    const rows = data || [];
    if (defaultAng) Cache.set("absensi_panitia", rows);
    return rows;
  } catch (err) {
    if ( adalahOfflineErr(err) ) {
      const c = Cache.get("absensi_panitia");
      if (Array.isArray(c)) {
        return acaraId ? c.filter((r) => Number(r.acara_id) === Number(acaraId)) : c;
      }
    }
    throw err;
  }
}

async function buatAbsensiAcara(userId, f) {
  const { data, error } = await supa.rpc("buat_absensi_acara", {
    p_user_id: userId,
    p_nama_acara: f.nama_acara || "",
    p_tanggal: f.tanggal,
    p_lokasi: f.lokasi || "",
    p_catatan: f.catatan || "",
    p_panitia: Array.isArray(f.panitia) ? f.panitia : [],
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("absensi_acara");
  Cache.del("absensi_panitia");
  return data;
}

async function updateAbsensiAcara(userId, id, f) {
  const { data, error } = await supa.rpc("update_absensi_acara", {
    p_user_id: userId,
    p_id: id,
    p_nama_acara: f.nama_acara || "",
    p_tanggal: f.tanggal,
    p_lokasi: f.lokasi || "",
    p_catatan: f.catatan || "",
    p_panitia: Array.isArray(f.panitia) ? f.panitia : null,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi_acara");
  Cache.del("absensi_panitia");
  return data;
}

async function hapusAbsensiAcara(userId, id) {
  const { data, error } = await supa.rpc("hapus_absensi_acara", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi_acara");
  Cache.del("absensi_panitia");
  return data;
}

async function setStatusAbsensiPanitia(userId, panitiaId, status, alasan = "") {
  const { data, error } = await supa.rpc("set_status_absensi_panitia", {
    p_user_id: userId,
    p_panitia_id: panitiaId,
    p_status: status,
    p_alasan: alasan || "",
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi_panitia");
  return data;
}

async function setSemuaAbsensiPanitia(userId, acaraId, mode = "sisa_belum", status = "alpha") {
  const { data, error } = await supa.rpc("set_semua_absensi_panitia", {
    p_user_id: userId,
    p_acara_id: acaraId,
    p_mode: mode,
    p_status: status,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("absensi_panitia");
  return data;
}

// =========================================================================
// ABSENSI QR V2 — 2 mode dinamis (20 dtk) + alur Draft -> Auto-Publish
// Dipakai di osis/absensi.html (rutin) & osis/absensi-panitia.html (panitia).
// Lihat database/migrations/migrasi-absensi-qr-v2.sql.
// =========================================================================
async function qrAbsenSesiList(userId, opts = {}) {
  const { data, error } = await supa.rpc("qr_absen_sesi_list", {
    p_user_id: userId,
    p_target: opts.target || "rutin",
    p_angkatan_id: DbScope.angkatanId(opts.angkatan_id),
    p_acara_id: opts.acara_id ? Number(opts.acara_id) : null,
  });
  if (error) {
    if (/does not exist|schema cache|42883|42P01|PGRST202/i.test(String(error.message || "") + " " + String(error.code || ""))) {
      return { status: "ERR_BELUM_MIGRASI", sesi: [] };
    }
    throw error;
  }
  if (data && Number(data.auto_published || 0) > 0) {
    Cache.del("absensi");
    Cache.del("absensi_panitia");
    Cache.del("absensi_kegiatan");
  }
  return data || { status: "ERR_UNKNOWN", sesi: [] };
}

async function qrAbsenSesiBuat(userId, f = {}) {
  const { data, error } = await supa.rpc("qr_absen_sesi_buat", {
    p_user_id: userId,
    p_target: f.target || "rutin",
    p_tanggal: f.tanggal || null,
    p_kegiatan: f.kegiatan || "",
    p_publish_at: f.publish_at || null,
    p_auto_alpha: !!f.auto_alpha,
    p_tahun_roster: f.tahun_roster != null ? Number(f.tahun_roster) : null,
    p_acara_id: f.acara_id ? Number(f.acara_id) : null,
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenSesiUbah(userId, sesiId, f = {}) {
  const { data, error } = await supa.rpc("qr_absen_sesi_ubah", {
    p_user_id: userId,
    p_sesi_id: Number(sesiId),
    p_publish_at: f.publish_at ?? null,
    p_auto_alpha: typeof f.auto_alpha === "boolean" ? f.auto_alpha : null,
    p_kegiatan: typeof f.kegiatan === "string" ? f.kegiatan : null,
  });
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenSesiToken(userId, sesiId) {
  const { data, error } = await supa.rpc("qr_absen_sesi_token", {
    p_user_id: userId,
    p_sesi_id: Number(sesiId),
  });
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenSesiPublish(userId, sesiId) {
  const { data, error } = await supa.rpc("qr_absen_sesi_publish", {
    p_user_id: userId,
    p_sesi_id: Number(sesiId),
  });
  if (error) throw error;
  Cache.del("absensi");
  Cache.del("absensi_panitia");
  Cache.del("absensi_kegiatan");
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenSesiBatal(userId, sesiId) {
  const { data, error } = await supa.rpc("qr_absen_sesi_batal", {
    p_user_id: userId,
    p_sesi_id: Number(sesiId),
  });
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenDraftSet(userId, sesiId, f = {}) {
  const { data, error } = await supa.rpc("qr_absen_draft_set", {
    p_user_id: userId,
    p_sesi_id: Number(sesiId),
    p_nama: f.nama || "",
    p_status: f.status || "hadir",
    p_alasan: f.alasan || "",
    p_panitia_id: f.panitia_id ? Number(f.panitia_id) : null,
    p_tahun: f.tahun != null ? Number(f.tahun) : null,
  });
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenDraftHapus(userId, draftId) {
  const { data, error } = await supa.rpc("qr_absen_draft_hapus", {
    p_user_id: userId,
    p_draft_id: Number(draftId),
  });
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenKartuToken() {
  const { data, error } = await supa.rpc("qr_absen_kartu_token");
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenScanSesi(token) {
  const { data, error } = await supa.rpc("qr_absen_scan_sesi", {
    p_token: token || "",
  });
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

async function qrAbsenScanKartu(userId, sesiId, token) {
  const { data, error } = await supa.rpc("qr_absen_scan_kartu", {
    p_user_id: userId,
    p_sesi_id: Number(sesiId),
    p_token: token || "",
  });
  if (error) throw error;
  return data || { status: "ERR_UNKNOWN" };
}

// =========================================================================
// TABUNGAN PENGURUS - setoran per orang (halaman osis/tabungan)
// Tampil satu tabel per orang + running total per orang (dihitung client).
// =========================================================================
async function getTabungan(angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  try {
    try {
      const { data, error } = await DbScope.queryAngkatan((angId) => {
        let q = supa
          .from("osis_tabungan")
          .select(
            "id, nama, tanggal, nominal, jenis, cek, created_by, pengunggah, created_at, updated_at" + (angId ? ", angkatan_id" : ""),
          )
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false });
        if (angId) q = q.eq("angkatan_id", angId);
        return q;
      }, angkatanId);
      if (error) throw error;
      const rows = data || [];
      if (defaultAng) Cache.set("tabungan", rows);
      return rows;
    } catch (err) {
      // kolom jenis belum ada (migrasi belum di-run) — pakai kolom lama
      if (!String(err.message || "").match(/jenis|column/i)) throw err;
      const { data, error } = await DbScope.queryAngkatan((angId) => {
        let q = supa
          .from("osis_tabungan")
          .select(
            "id, nama, tanggal, nominal, cek, created_by, pengunggah, created_at, updated_at" + (angId ? ", angkatan_id" : ""),
          )
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false });
        if (angId) q = q.eq("angkatan_id", angId);
        return q;
      }, angkatanId);
      if (error) throw error;
      const rows = (data || []).map((r) => ({ ...r, jenis: "masuk" }));
      if (defaultAng) Cache.set("tabungan", rows);
      return rows;
    }
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get("tabungan");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}
async function buatTabungan(userId, f) {
  const { data, error } = await supa.rpc("buat_tabungan", {
    p_user_id: userId,
    p_nama: f.nama,
    p_tanggal: f.tanggal,
    p_nominal: f.nominal,
    p_jenis: f.jenis === "keluar" ? "keluar" : "masuk",
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("tabungan");
  return data;
}
async function updateTabungan(userId, id, f) {
  const { data, error } = await supa.rpc("update_tabungan", {
    p_user_id: userId,
    p_id: id,
    p_nama: f.nama,
    p_tanggal: f.tanggal,
    p_nominal: f.nominal,
    p_jenis: f.jenis === "keluar" ? "keluar" : "masuk",
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("tabungan");
}
async function toggleTabunganCek(userId, id, cek) {
  const { data, error } = await supa.rpc("toggle_tabungan_cek", {
    p_user_id: userId,
    p_id: id,
    p_cek: !!cek,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("tabungan");
}
async function hapusTabungan(userId, id) {
  const { data, error } = await supa.rpc("hapus_tabungan", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("tabungan");
}

// =========================================================================
// EVALUASI - DB-driven (halaman osis/evaluasi)
// =========================================================================
async function getEvaluasi(limit, offset) {
  let q = supa
    .from("osis_evaluasi")
    .select(
      "id, nama_kegiatan, agenda_id, proker_id, tgl_kegiatan, divisi, pj, status, rating_total, r_persiapan, r_pelaksanaan, r_koordinasi, r_waktu, r_anggaran, baik, kendala, penyebab, solusi, perbaiki, rekomendasi, dokumentasi, tugas, created_by, pengunggah, created_at, updated_at",
    )
    .order("tgl_kegiatan", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  q = terapkanRange(q, limit, offset);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}
async function buatEvaluasi(userId, f) {
  const { data, error } = await supa.rpc("buat_evaluasi", {
    p_user_id: userId,
    p_nama_kegiatan: f.nama_kegiatan,
    p_agenda_id: f.agenda_id,
    p_proker_id: f.proker_id,
    p_tgl_kegiatan: f.tgl_kegiatan,
    p_divisi: f.divisi,
    p_pj: f.pj,
    p_status: f.status,
    p_rating_total: f.rating_total,
    p_r_persiapan: f.r_persiapan,
    p_r_pelaksanaan: f.r_pelaksanaan,
    p_r_koordinasi: f.r_koordinasi,
    p_r_waktu: f.r_waktu,
    p_r_anggaran: f.r_anggaran,
    p_baik: f.baik,
    p_kendala: f.kendala,
    p_penyebab: f.penyebab,
    p_solusi: f.solusi,
    p_perbaiki: f.perbaiki,
    p_rekomendasi: f.rekomendasi,
    p_dokumentasi: f.dokumentasi,
    p_tugas: f.tugas,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("evaluasi");
  return data;
}
async function updateEvaluasi(userId, id, f) {
  const { data, error } = await supa.rpc("update_evaluasi", {
    p_user_id: userId,
    p_id: id,
    p_nama_kegiatan: f.nama_kegiatan,
    p_agenda_id: f.agenda_id,
    p_proker_id: f.proker_id,
    p_tgl_kegiatan: f.tgl_kegiatan,
    p_divisi: f.divisi,
    p_pj: f.pj,
    p_status: f.status,
    p_rating_total: f.rating_total,
    p_r_persiapan: f.r_persiapan,
    p_r_pelaksanaan: f.r_pelaksanaan,
    p_r_koordinasi: f.r_koordinasi,
    p_r_waktu: f.r_waktu,
    p_r_anggaran: f.r_anggaran,
    p_baik: f.baik,
    p_kendala: f.kendala,
    p_penyebab: f.penyebab,
    p_solusi: f.solusi,
    p_perbaiki: f.perbaiki,
    p_rekomendasi: f.rekomendasi,
    p_dokumentasi: f.dokumentasi,
    p_tugas: f.tugas,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("evaluasi");
}
async function hapusEvaluasi(userId, id) {
  const { data, error } = await supa.rpc("hapus_evaluasi", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("evaluasi");
}

// =========================================================================
// FORMULIR - DB-driven form builder (halaman osis/formulir)
// =========================================================================
async function getFormulir() {
  try {
    const { data, error } = await supa
      .from("osis_formulir")
      .select(
        "id, judul, deskripsi, status, settings, slug, created_by, pengunggah, created_at, updated_at",
      )
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data || [];
  } catch (err) {
    if (!String(err.message || "").match(/slug|column/i)) throw err;
    const { data, error } = await supa
      .from("osis_formulir")
      .select(
        "id, judul, deskripsi, status, settings, created_by, pengunggah, created_at, updated_at",
      )
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return (data || []).map((f) => ({ ...f, slug: "" }));
  }
}
async function setFormulirSlug(userId, id, slug) {
  const { data, error } = await supa.rpc("set_formulir_slug", {
    p_user_id: userId,
    p_id: id,
    p_slug: slug,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("formulir");
}
async function getPertanyaan(formId) {
  const { data, error } = await supa
    .from("osis_pertanyaan")
    .select("id, form_id, tipe, teks, opsi, wajib, config, urutan")
    .eq("form_id", formId)
    .order("urutan", { ascending: true });
  if (error) throw error;
  return data || [];
}
async function getRespons(formId, limit, offset) {
  let q = supa
    .from("osis_respons")
    .select("id, form_id, jawaban, created_by, created_at")
    .eq("form_id", formId)
    .order("created_at", { ascending: false });
  q = terapkanRange(q, limit, offset);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}
async function simpanFormulir(
  userId,
  id,
  judul,
  deskripsi,
  status,
  settings,
  pertanyaan,
) {
  const { data, error } = await supa.rpc("simpan_formulir", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_status: status,
    p_settings: settings,
    p_pertanyaan: pertanyaan,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("formulir");
  return data;
}
async function hapusFormulir(userId, id) {
  const { data, error } = await supa.rpc("hapus_formulir", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("formulir");
}
async function kirimRespons(formId, jawaban, userId) {
  const { data, error } = await supa.rpc("kirim_respons", {
    p_form_id: formId,
    p_jawaban: jawaban,
    p_user_id: userId || null,
  });
  if (error) throw error;
  cekId(data);
  Cache.del("formulir");
  return data;
}

// =========================================================================
// AGENDA PER SEKBID - DB-driven (judul, deskripsi, tanggal, lokasi, status, fotos)
// =========================================================================
function agendaKunciView(sekbidId, nama) {
  const sb = sekbidId ? String(sekbidId) : "all";
  const nm = nama ? String(nama).trim().toLowerCase() : "all";
  return "agenda_view_" + sb + "_" + nm;
}

async function getAgendaBySekbid(sekbidId, limit, offset, nama, angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  const kunciSb = "agenda_sb_" + sekbidId;
  const kunciView = agendaKunciView(sekbidId, nama);
  try {
    const { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("sekbid_agenda")
        .select(
          "id, sekbid_id, judul, deskripsi, tanggal, lokasi, status, fotos, pengunggah, created_at" + (angId ? ", angkatan_id" : ""),
        )
        .eq("sekbid_id", sekbidId)
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false });
      if (angId) q = q.eq("angkatan_id", angId);
      if (nama) q = q.eq("pengunggah", nama);
      return terapkanRange(q, limit, offset);
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (defaultAng && !offset) {
      // Simpan 15 item terakhir untuk kombinasi filter ini (termasuk saat difilter per pengurus)
      Cache.set(kunciView, rows);
      if (!nama) simpanListCache(kunciSb, rows, !limit || rows.length < limit);
      simpanListCache("agenda_all", rows, false);
    }
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      if (defaultAng) {
        const cv = Cache.get(kunciView);
        if (Array.isArray(cv)) return limit ? cv.slice(0, limit) : cv;
        if (!nama) {
          const csb = Cache.get(kunciSb);
          if (Array.isArray(csb)) return limit ? csb.slice(0, limit) : csb;
        }
      }
      const semua = Cache.get("agenda_all");
      if (Array.isArray(semua)) {
        const nmLow = nama ? String(nama).trim().toLowerCase() : "";
        const saring = semua.filter((r) =>
          String(r && r.sekbid_id) === String(sekbidId) &&
          (!nmLow || String((r && r.pengunggah) || "").trim().toLowerCase() === nmLow)
        );
        return limit ? saring.slice(0, limit) : saring;
      }
    }
    throw err;
  }
}
async function getAllAgenda(limit, offset, nama, angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  const kunciView = agendaKunciView(null, nama);
  try {
    const { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("sekbid_agenda")
        .select(
          "id, sekbid_id, judul, deskripsi, tanggal, lokasi, status, fotos, pengunggah, created_at" + (angId ? ", angkatan_id" : ""),
        )
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false });
      if (angId) q = q.eq("angkatan_id", angId);
      if (nama) q = q.eq("pengunggah", nama);
      return terapkanRange(q, limit, offset);
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (defaultAng && !offset) {
      Cache.set(kunciView, rows);
      simpanListCache("agenda_all", rows, !nama && (!limit || rows.length < limit));
    }
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      if (defaultAng) {
        const cv = Cache.get(kunciView);
        if (Array.isArray(cv)) return limit ? cv.slice(0, limit) : cv;
      }
      const c = Cache.get("agenda_all");
      if (Array.isArray(c)) {
        const nmLow = nama ? String(nama).trim().toLowerCase() : "";
        const saring = nmLow ? c.filter((r) => r && String(r.pengunggah || "").trim().toLowerCase() === nmLow) : c;
        return limit ? saring.slice(0, limit) : saring;
      }
    }
    throw err;
  }
}
// Daftar pengurus buat filter "nama" di halaman agenda: [{nama, sekbid_id, angkatan}].
// sekbid dari osis_users.sekbid_id; kalau kosong dicocokin dari jabatan ke
// nama sekbid (mis. jabatan "Kewirausahaan" -> sekbid 14).
async function getNamaPengurus(angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  try {
    const [usersRes, sekbidRes] = await Promise.all([
      DbScope.queryAngkatan((angId) => {
        let q = supa
          .from("osis_users")
          .select("nama, jabatan, sekbid_id, angkatan" + (angId ? ", angkatan_id" : ""))
          .order("nama", { ascending: true });
        if (angId) q = q.or(`angkatan_id.eq.${angId},angkatan_id.is.null`);
        return q;
      }, angkatanId),
      supa.from("sekbid").select("id, nama"),
    ]);
    if (usersRes.error) throw usersRes.error;
    if (sekbidRes.error) throw sekbidRes.error;
    const byJabatan = {};
    (sekbidRes.data || []).forEach(s => {
      const key = String(s.nama || "").trim().toLowerCase();
      if (key && !(key in byJabatan)) byJabatan[key] = s.id;
    });
    const uniq = {};
    (usersRes.data || []).forEach(r => {
      const nama = String(r.nama || "").trim();
      if (!nama || uniq[nama]) return;
      const jab = String(r.jabatan || "").trim().toLowerCase();
      const sb = r.sekbid_id != null ? parseInt(r.sekbid_id, 10) : byJabatan[jab];
      uniq[nama] = { nama, sekbid_id: Number.isFinite(sb) ? sb : null, angkatan: String(r.angkatan || "").trim() };
    });
    const hasil = Object.values(uniq);
    if (defaultAng) Cache.set("nama_pengurus", hasil);
    return hasil;
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get("nama_pengurus");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}
async function buatAgenda(
  userId,
  sekbidId,
  judul,
  deskripsi,
  tanggal,
  lokasi,
  status,
  fotos,
  angkatanId,
) {
  const { data, error } = await supa.rpc("buat_agenda", {
    p_user_id: userId,
    p_sekbid_id: sekbidId,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_tanggal: tanggal,
    p_lokasi: lokasi,
    p_status: status,
    p_fotos: fotos,
    p_angkatan_id: DbScope.angkatanId(angkatanId),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("agenda_" + sekbidId);
  Cache.del("agenda_all");
  Cache.delPrefix("agenda_");
  return data;
}
async function updateAgenda(
  userId,
  id,
  judul,
  deskripsi,
  tanggal,
  lokasi,
  status,
  fotos,
) {
  const { data, error } = await supa.rpc("update_agenda", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_tanggal: tanggal,
    p_lokasi: lokasi,
    p_status: status,
    p_fotos: fotos,
  });
  if (error) throw error;
  cekOk(data);
  // invalidate all agenda caches (simple)
  Cache.del("agenda_all");
  Cache.delPrefix("agenda_");
}
async function hapusAgenda(userId, id) {
  const { data, error } = await supa.rpc("hapus_agenda", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("agenda_all");
  Cache.delPrefix("agenda_");
}

// =========================================================================
// GALLERY - dokumentasi kegiatan (judul + foto, khusus akun OSIS)
// =========================================================================

// Ambil semua kegiatan (terbaru di atas)
async function getGallery(limit = 100, offset = 0) {
  try {
    const reqLim = !offset ? Math.max(limit, BATAS_CACHE_RINGKAS) : limit;
    const { data, error } = await supa
      .from("gallery")
      .select("id, judul, deskripsi, fotos, created_by, pengunggah, created_at")
      .order("created_at", { ascending: false })
      .range(offset, offset + reqLim - 1);
    if (error) throw error;
    const rows = data || [];
    if (!offset) {
      const valid = rows.filter((g) => Array.isArray(g && g.fotos) && g.fotos.length > 0);
      simpanListCache("gallery", valid, rows.length < reqLim);
      return rows.slice(0, limit);
    }
    return rows;
  } catch (err) {
    if (!offset && adalahOfflineErr(err)) {
      const c = Cache.get("gallery");
      if (Array.isArray(c)) return c.slice(0, limit);
    }
    throw err;
  }
}

// Tambah kegiatan, balikin id barunya (<=0 = gagal, server validasi)
async function buatGallery(userId, judul, deskripsi, fotos) {
  const { data, error } = await supa.rpc("buat_gallery", {
    p_user_id: userId,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_fotos: fotos,
  });
  if (error) throw error;
  Cache.del("gallery");
  return data || 0;
}

// Append 1 foto ke kegiatan yang udah ada
async function galeriAddFoto(userId, id, path) {
  const { data, error } = await supa.rpc("galeri_add_foto", {
    p_user_id: userId,
    p_id: id,
    p_path: path,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("gallery");
}

// Update judul & deskripsi kegiatan
async function galeriUpdateMeta(userId, id, judul, deskripsi) {
  const { data, error } = await supa.rpc("galeri_update_meta", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_deskripsi: deskripsi,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("gallery");
}

// Update fotos galeri (hapus 1 foto)
async function galeriUpdateFotos(userId, id, fotos) {
  const { data, error } = await supa.rpc("galeri_update_fotos", {
    p_user_id: userId,
    p_id: id,
    p_fotos: fotos,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("gallery");
}

// Hapus kegiatan (server validasi id OSIS)
async function hapusGallery(userId, id) {
  const { data, error } = await supa.rpc("hapus_gallery", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("gallery");
}

// =========================================================================
// FEED - scrolling foto + video ala IG (like, komen, share).
// Upload bebas semua akun OSIS; hapus = pemilik / super_admin.
// Komen wajib login; like/share bebas (user_key per perangkat).
// Bentuk post: {id, media_type, media_key, caption, pengunggah,
// share_count, created_at, like_count, comment_count, liked}.
// Lihat migrasi-feed.sql.
// =========================================================================
function feedBelumMigrasi(err) {
  const msg = String((err && (err.message || err.hint || err.details)) || "");
  return (
    (err && (err.code === "42P01" || err.code === "PGRST202" || err.code === "42883")) ||
    /does not exist|not found|schema cache|could not find|feed_posts|feed_likes|feed_comments|feed_/i.test(msg)
  );
}

function feedErrMigrasi() {
  const e = new Error("FEED_NO_TABLE");
  return e;
}

async function feedPostsList(limit, offset, userKey) {
  const lim = limit || 8;
  const off = offset || 0;
  try {
    const reqLim = !off ? Math.max(lim, BATAS_CACHE_RINGKAS) : lim;
    const { data, error } = await supa.rpc("feed_posts_list", {
      p_limit: reqLim,
      p_offset: off,
      p_user_key: userKey || "",
    });
    if (error) {
      if (feedBelumMigrasi(error)) throw feedErrMigrasi();
      throw error;
    }
    const rows = Array.isArray(data) ? data : [];
    if (!off) {
      simpanListCache("feed", rows, rows.length < reqLim);
      return rows.slice(0, lim);
    }
    return rows;
  } catch (err) {
    if (!off && adalahOfflineErr(err)) {
      const c = Cache.get("feed");
      if (Array.isArray(c)) return c.slice(0, lim);
    }
    throw err;
  }
}

// 1 postingan buat deep-link (#/feed?id=...). Balikin objek / null.
async function feedPostSatu(id, userKey) {
  try {
    const { data, error } = await supa.rpc("feed_post_satu", {
      p_id: id,
      p_user_key: userKey || "",
    });
    if (error) {
      if (feedBelumMigrasi(error)) throw feedErrMigrasi();
      throw error;
    }
    return data || null;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("feed");
      if (Array.isArray(c)) return c.find((x) => String(x && x.id) === String(id)) || null;
    }
    throw err;
  }
}

async function feedPostBuat(userId, f) {
  const kat = String(f.kategori || "aib").toLowerCase();
  const { data, error } = await supa.rpc("feed_post_buat", {
    p_user_id: userId,
    p_media_type: f.media_type || "photo",
    p_media_key: f.media_key || "",
    p_thumb_key: f.thumb_key || "",
    p_caption: f.caption || "",
    p_kategori: ["aib", "serius", "kocak"].includes(kat) ? kat : "aib",
  });
  if (error) {
    if (feedBelumMigrasi(error)) throw feedErrMigrasi();
    throw error;
  }
  cekId(data);
  Cache.del("feed");
  return data;
}

async function feedPostHapus(userId, id) {
  const { data, error } = await supa.rpc("feed_post_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("feed");
}

async function feedLikeToggle(postId, userKey) {
  const { data, error } = await supa.rpc("feed_like_toggle", {
    p_post_id: postId,
    p_user_key: userKey || "",
  });
  if (error) {
    if (feedBelumMigrasi(error)) throw feedErrMigrasi();
    throw error;
  }
  if (typeof data === "string" && /^ERR/i.test(data)) throw new Error(data);
  const n = parseInt(data, 10);
  if (!Number.isFinite(n) || n < 0) throw new Error("LIKE_GAGAL");
  return n;
}

async function feedKomenList(postId, limit, offset) {
  const { data, error } = await supa.rpc("feed_komen_list", {
    p_post_id: postId,
    p_limit: limit || 20,
    p_offset: offset || 0,
  });
  if (error) {
    if (feedBelumMigrasi(error)) throw feedErrMigrasi();
    throw error;
  }
  return Array.isArray(data) ? data : [];
}

async function feedKomenTambah(postId, userKey, nama, teks) {
  const { data, error } = await supa.rpc("feed_komen_tambah", {
    p_post_id: postId,
    p_user_key: userKey || "",
    p_nama: nama || "Anonim",
    p_teks: teks || "",
  });
  if (error) {
    if (feedBelumMigrasi(error)) throw feedErrMigrasi();
    throw error;
  }
  cekId(data);
  return data;
}

async function feedKomenHapus(userId, userKey, id) {
  const { data, error } = await supa.rpc("feed_komen_hapus", {
    p_user_id: userId || 0,
    p_user_key: userKey || "",
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

async function feedShareCat(postId) {
  try {
    await supa.rpc("feed_share_cat", { p_post_id: postId });
  } catch {}
}

// =========================================================================
// SITE CONTENT - teks editable (hero/visi/misi/pembina/dll)
// =========================================================================

async function getSiteContent() {
  try {
    const { data, error } = await supa
      .from("site_content")
      .select("kunci, nilai");
    if (error) throw error;
    const rows = data || [];
    Cache.set("site_content", rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get("site_content");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

async function saveSiteText(userId, kunci, nilai) {
  const { data, error } = await supa.rpc("save_site_text", {
    p_user_id: userId,
    p_key: kunci,
    p_value: nilai,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("site_content");
}

// =========================================================================
// SIDEBAR DINAMIS - config pusat milik super_admin (site_content).
// Baca publik, tulis hanya pengelola Site (termasuk super_admin).
// Kunci: "sidebar_menu" (folder /osis). "sidebar_menu_bin" legacy
// (folder /osisbin yang sudah dihapus) — diabaikan, jangan dipakai baru.
// =========================================================================
async function getSidebarMenu(kunci) {
  const { data, error } = await supa
    .from("site_content")
    .select("nilai")
    .eq("kunci", kunci)
    .maybeSingle();
  if (error) throw error;
  if (!data || !data.nilai) return null;
  try {
    const arr = JSON.parse(data.nilai);
    return Array.isArray(arr) ? arr : null;
  } catch {
    return null;
  }
}

async function simpanSidebarMenu(userId, kunci, menu) {
  const { data, error } = await supa.rpc("simpan_sidebar", {
    p_user_id: userId,
    p_key: kunci,
    p_menu: menu,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("sidebar_" + kunci);
}

// =========================================================================
// BOTTOM NAV + SHEET DINAMIS - config pusat milik super_admin.
// Kunci "bottomnav_menu": { tabs: [{route,label,icon}], sheet: [...] }.
// Baca publik, tulis hanya pengelola Site (termasuk super_admin).
// Bentuk & validasi server: lihat migrasi-bottomnav.sql.
// =========================================================================
async function getBottomnav() {
  const { data, error } = await supa
    .from("site_content")
    .select("nilai")
    .eq("kunci", "bottomnav_menu")
    .maybeSingle();
  if (error) throw error;
  if (!data || !data.nilai) return null;
  try {
    const obj = JSON.parse(data.nilai);
    if (obj && Array.isArray(obj.tabs) && Array.isArray(obj.sheet)) return obj;
    return null;
  } catch {
    return null;
  }
}

async function simpanBottomnav(userId, menu) {
  const { data, error } = await supa.rpc("simpan_bottomnav", {
    p_user_id: userId,
    p_menu: menu,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("bottomnav");
}

// =========================================================================
// ADMIN - CRUD & STORAGE
// =========================================================================

async function getSemuaPengaturan() {
  const { data, error } = await supa.from("pengaturan").select("kunci, nilai");
  if (error) throw error;
  const hasil = {};
  (data || []).forEach((p) => {
    if (p && p.kunci && p.kunci !== "admin_pin") hasil[p.kunci] = p.nilai;
  });
  Cache.set("pengaturan", hasil);
  return hasil;
}

async function simpanPengaturan(kunci, nilai) {
  const { data, error } = await supa.rpc("simpan_pengaturan", {
    p_user_id: _uid(),
    p_kunci: kunci,
    p_nilai: nilai,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("pengaturan");
}

// userId diambil dari sesi login (biar signature lama tetap kompatibel).
function _uid() {
  try {
    const u = (typeof OsisAuth !== "undefined" && OsisAuth.getUser) ? OsisAuth.getUser() : null;
    return (u && u.mode === "osis" && u.id) ? u.id : null;
  } catch { return null; }
}

async function simpanPimpinan(row) {
  const { data, error } = await supa.rpc("simpan_pimpinan", {
    p_user_id: _uid(), p_tahun: row.tahun, p_ketua_nama: row.ketua_nama || "",
    p_wakil_nama: row.wakil_nama || "", p_ketua_foto: row.ketua_foto || "",
    p_wakil_foto: row.wakil_foto || "", p_foto_angkatan: row.foto_angkatan || ""
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("pimpinan");
}

async function hapusPimpinan(tahun) {
  const { data, error } = await supa.rpc("hapus_pimpinan", {
    p_user_id: _uid(), p_tahun: tahun
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("pimpinan");
}

// Anggota SIMPLE: cuma nama, jabatan, kelas, username (+ tahun).
// Dipakai absen & admin anggota. Tanpa urutan/foto/biodata (sort nama A-Z).
async function tambahAnggota(row) {
  const { data, error } = await supa.rpc("tambah_anggota", {
    p_user_id: _uid(), p_tahun: row.tahun, p_nama: row.nama || "",
    p_jabatan: row.jabatan || "", p_kelas: row.kelas || "", p_username: row.username || "",
    p_angkatan_id: DbScope.angkatanId(row.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("anggota");
  return data;
}

async function updateAnggota(id, row) {
  const args = {
    p_user_id: _uid(), p_id: id, p_nama: row.nama || "",
    p_jabatan: row.jabatan || "",
    p_kelas: ("kelas" in row) ? (row.kelas || "") : null,
    p_username: ("username" in row) ? (row.username || "") : null
  };
  const { data, error } = await supa.rpc("update_anggota", args);
  if (error) throw error;
  cekOk(data);
  Cache.del("anggota");
}

async function hapusAnggota(id) {
  const { data, error } = await supa.rpc("hapus_anggota", {
    p_user_id: _uid(), p_id: id
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("anggota");
}

// Baris anggota milik user yang login (cocok username). null kalau tidak ada.
async function getAnggotaSaya(angkatanId) {
  const uid = _uid();
  if (!uid) return null;
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  try {
    const { data, error } = await supa.rpc("anggota_saya", {
      p_user_id: uid,
      p_angkatan_id: DbScope.angkatanId(angkatanId),
    });
    if (error) throw error;
    if (defaultAng && data) Cache.set("anggota_saya", data);
    return data || null;
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      return Cache.get("anggota_saya") || null;
    }
    throw err;
  }
}

// =========================================================================
// PENGURUS — biodata lengkap (tabel pengurus, hasil rename dari anggota lama)
// Dipakai halaman pengurus, homepage struktur & dashboard.
// =========================================================================
async function tambahPengurus(row) {
  const args = {
    p_user_id: _uid(), p_tahun: row.tahun, p_nama: row.nama || "",
    p_jabatan: row.jabatan || "", p_urutan: row.urutan ?? 99, p_foto: row.foto || "",
    p_panggilan: row.panggilan || "", p_ttl: row.ttl || "",
    p_visi: row.visi || "", p_misi: row.misi || "",
    p_ig: row.ig || "", p_wa: row.wa || "", p_tiktok: row.tiktok || "",
    p_motto: row.motto || "", p_kelas: row.kelas || "", p_username: row.username || ""
  };
  const { data, error } = await supa.rpc("tambah_pengurus", args);
  if (error) throw error;
  cekId(data);
  Cache.del("pengurus");
  return data;
}

async function updatePengurus(id, row) {
  // Field biodata yang TIDAK disertakan dikirim null = jangan ubah.
  const bio = (k) => (k in row ? row[k] || "" : null);
  const args = {
    p_user_id: _uid(), p_id: id, p_nama: row.nama || "",
    p_jabatan: row.jabatan || "", p_urutan: row.urutan ?? 99,
    p_foto: ("foto" in row) ? (row.foto || "") : null,
    p_panggilan: bio("panggilan"), p_ttl: bio("ttl"),
    p_visi: bio("visi"), p_misi: bio("misi"),
    p_ig: bio("ig"), p_wa: bio("wa"), p_tiktok: bio("tiktok"),
    p_motto: bio("motto"), p_kelas: bio("kelas"), p_username: bio("username")
  };
  const { data, error } = await supa.rpc("update_pengurus", args);
  if (error) throw error;
  cekOk(data);
  Cache.del("pengurus");
}

async function hapusPengurus(id) {
  const { data, error } = await supa.rpc("hapus_pengurus", {
    p_user_id: _uid(), p_id: id
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("pengurus");
}

// Baris pengurus milik user yang login (cocok username). null kalau tidak ada.
async function getPengurusSaya() {
  const uid = _uid();
  if (!uid) return null;
  try {
    const { data, error } = await supa.rpc("pengurus_saya", { p_user_id: uid });
    if (error) throw error;
    if (data) Cache.set("pengurus_saya", data);
    return data || null;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      return Cache.get("pengurus_saya") || null;
    }
    throw err;
  }
}

// Update biodata MILIK SENDIRI (nama & jabatan dikunci di server).
async function updatePengurusSendiri(id, row) {
  const { data, error } = await supa.rpc("update_pengurus_sendiri", {
    p_user_id: _uid(), p_id: id,
    p_panggilan: row.panggilan || "", p_ttl: row.ttl || "", p_kelas: row.kelas || "",
    p_visi: row.visi || "", p_misi: row.misi || "",
    p_ig: row.ig || "", p_wa: row.wa || "", p_tiktok: row.tiktok || "",
    p_motto: row.motto || "", p_foto: row.foto || ""
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("pengurus");
}

async function tambahSekbid(row) {
  const { data, error } = await supa.rpc("tambah_sekbid", {
    p_user_id: _uid(), p_nama: row.nama || "", p_kategori: row.kategori || "",
    p_icon: row.icon || "", p_deskripsi: row.deskripsi || "",
    p_urutan: row.urutan ?? 99, p_foto: row.foto || ""
  });
  if (error) throw error;
  cekId(data);
  Cache.del("sekbid");
  return data;
}

async function updateSekbid(id, row) {
  const { data, error } = await supa.rpc("update_sekbid", {
    p_user_id: _uid(), p_id: id, p_nama: row.nama || "", p_kategori: row.kategori || "",
    p_icon: row.icon || "", p_deskripsi: row.deskripsi || "",
    p_urutan: row.urutan ?? 99, p_foto: row.foto || ""
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("sekbid");
}

async function hapusSekbid(id) {
  const { data, error } = await supa.rpc("hapus_sekbid", {
    p_user_id: _uid(), p_id: id
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("sekbid");
}

async function simpanWebFoto(kunci, path) {
  const { data, error } = await supa.rpc("simpan_web_foto", {
    p_user_id: _uid(), p_kunci: kunci, p_path: path
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("web_foto");
}

// Daftar halaman yang boleh dikendalikan user (buat sweeping tombol).
// {halaman:[], sekbid_id, sekbid_nama, super, angkatan_id, angkatan, lintas_angkatan} — null kalau belum dimuat.
async function aksesSaya(userId) {
  const { data, error } = await supa.rpc("akses_saya", { p_user_id: userId });
  if (error) throw error;
  return data || { halaman: [], sekbid_id: null, sekbid_nama: null, super: false, angkatan_id: null, angkatan: "", lintas_angkatan: false };
}

// Bagi/cabut akses (hanya super_admin). Param sekbid LEGACY (sekbid otomatis
// dari jabatan) — selalu kirim null/false, dipertahankan biar cocok RPC.
async function setAkses(adminId, targetId, halaman, sekbidId = null, ubahSekbid = false) {
  const { data, error } = await supa.rpc("set_akses", {
    p_admin: adminId, p_target: targetId, p_halaman: halaman || [],
    p_sekbid_id: sekbidId, p_ubah_sekbid: !!ubahSekbid
  });
  if (error) throw error;
  cekOk(data);
  return data;
}

// Jadikan/cabut super_admin (hanya super_admin aktif). throw ERR_NO_AUTH /
// ERR_NOT_FOUND / ERR_SELF (tidak bisa cabut diri sendiri).
async function setSuper(adminId, targetId, jadikan) {
  const { data, error } = await supa.rpc("set_super", {
    p_admin: adminId, p_target: targetId, p_jadikan_super: !!jadikan,
  });
  if (error) throw error;
  cekOk(data);
  return data;
}

// Matriks semua user + haknya (hanya super_admin). Tanpa password.
async function aksesMatriks(adminId, angkatanId = null) {
  const kunci = "akses_matriks_" + (angkatanId === null || angkatanId === undefined ? "all" : String(angkatanId));
  try {
    const params = { p_admin: adminId };
    if (angkatanId !== null && angkatanId !== undefined) {
      params.p_angkatan_id = Number(angkatanId);
    }
    const { data, error } = await supa.rpc("akses_matriks", params);
    if (error) throw error;
    if (data && data.error) throw new Error(data.error);
    const rows = data || [];
    Cache.set(kunci, rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get(kunci);
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

// =========================================================================
// AKUN OSIS (osis_users) — halaman osis/users.html, KHUSUS super_admin.
// RPC: osis_user_list / tambah_osis_user / update_osis_user / hapus_osis_user.
// Semua tulis balikin 'OK' / id baru (text) / kode 'ERR_*'; modul halaman yang
// nerjemahin jadi pesan. Tabel osis_users gak punya policy tulis (RLS), jadi
// jangan pernah INSERT/UPDATE/DELETE langsung dari client.
// =========================================================================

// Daftar akun + status taut Auth + super + sekbid otomatis dari jabatan.
async function osisUserList(adminId, angkatanId = null) {
  const kunci = "osis_users_" + (angkatanId === null || angkatanId === undefined ? "all" : String(angkatanId));
  try {
    const params = { p_user_id: adminId };
    if (angkatanId !== null && angkatanId !== undefined) {
      params.p_angkatan_id = Number(angkatanId);
    }
    const { data, error } = await supa.rpc("osis_user_list", params);
    if (error) throw error;
    if (data && data.error) throw new Error(data.error);
    const rows = data || [];
    Cache.set(kunci, rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get(kunci);
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

// Tambah akun. Password awal = plaintext LEGACY buat klaim login pertama
// (boleh '' = akun dibuat tapi belum bisa login sampai diisi).
async function tambahOsisUser(adminId, f) {
  const { data, error } = await supa.rpc("tambah_osis_user", {
    p_user_id: adminId,
    p_username: f.username,
    p_nama: f.nama,
    p_jabatan: f.jabatan || "",
    p_angkatan: f.angkatan || "",
    p_password: f.password || "",
    p_angkatan_id: f.angkatan_id ? Number(f.angkatan_id) : null,
  });
  if (error) throw error;
  return data;
}

// Ubah akun. password = null -> tidak diubah; hanya berlaku untuk baris yang
// belum tertaut Auth (kalau sudah tertaut server balas ERR_LINKED).
async function updateOsisUser(adminId, id, f, password = null) {
  const { data, error } = await supa.rpc("update_osis_user", {
    p_user_id: adminId,
    p_id: id,
    p_username: f.username,
    p_nama: f.nama,
    p_jabatan: f.jabatan || "",
    p_angkatan: f.angkatan || "",
    p_password: password,
    p_angkatan_id: f.angkatan_id ? Number(f.angkatan_id) : null,
  });
  if (error) throw error;
  return data;
}

// Hapus akun (baris + akses + status super by username). Akun Auth dibiarkan.
async function hapusOsisUser(adminId, id) {
  const { data, error } = await supa.rpc("hapus_osis_user", {
    p_user_id: adminId,
    p_id: id,
  });
  if (error) throw error;
  return data;
}

// =========================================================================
// PAGING + INFINITE SCROLL generik (hemat egress: fetch per halaman, bukan sekaligus)
// - terapkanRange(q, limit, offset): tempel .range() bila limit diisi; tanpa
//   limit = tanpa batas (perilaku lama, buat pemanggil yang butuh data full).
// - pasangSentinel(id, cb): awasi div sentinel; sekali terlihat -> putus +
//   panggil cb. Render berikutnya memasang ulang. Tanpa IO = null (pemanggil
//   wajib sediakan fallback, mis. tombol "Muat lagi").
// =========================================================================
function terapkanRange(q, limit, offset) {
  if (limit == null) return q;
  const a = Math.max(0, (offset | 0));
  const b = a + Math.max(1, (limit | 0)) - 1;
  return q.range(a, b);
}
function pasangSentinel(id, cb) {
  const el = document.getElementById(id);
  if (!el) return null;
  if (!("IntersectionObserver" in window)) return null;
  const io = new IntersectionObserver((es) => {
    es.forEach((en) => {
      if (!en.isIntersecting) return;
      try { io.disconnect(); } catch {}
      try { cb(); } catch (err) { console.error(err); }
    });
  }, { rootMargin: "500px 0px" });
  io.observe(el);
  return io;
}

// =========================================================================
// WAWANCARA CALON OSIS - daftar calon + sesi + jawaban (halaman osis/wawancara)
// Baca langsung (RLS: khusus login OSIS). Tulis jawaban/status/catatan HANYA
// oleh petugas sesi yang ditugaskan (+ super_admin); kelola calon/pertanyaan/
// petugas butuh hak "wawancara". Buka/lihat boleh semua login OSIS.
// Belum migrasi (tabel/RPC tidak ada) -> error BUTUH_MIGRASI agar UI bisa
// menampilkan panduan, bukan pesan teknis.
// =========================================================================
function wawancaraButuhMigrasi(err) {
  return !!err && String((err && err.message) || err || "").match(
    /BUTUH_MIGRASI|wawancara_|relation .* does not exist|schema cache|PGRST202|42883|function .* does not exist/i);
}
// Baca cache-first (offline): sukses network -> Cache.set; gagal jaringan ->
// pakai cache terakhir; tanpa cache -> throw asli. Prioritas BUTUH_MIGRASI
// tetap dijaga agar UI menampilkan panduan migrasi, bukan pesan teknis.
function wawancaraCacheAmbil(kunci) {
  try {
    if (typeof Cache !== "undefined" && Cache.get) return Cache.get(kunci);
  } catch {}
  return null;
}
function wawancaraCacheSimpan(kunci, rows) {
  try {
    if (typeof Cache !== "undefined" && Cache.set) Cache.set(kunci, rows || []);
  } catch {}
}
async function getWawancaraCalon(angkatanId) {
  const kunci = "wawancara_calon";
  const kolomDasar = "id, nama, kelas, keterangan, tanggal, display_order, created_by, created_at, updated_at";
  const kolomHasil = kolomDasar + ", hasil, hasil_catatan, hasil_diumumkan, hasil_kakasuh, hasil_updated_at";
  try {
    let { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("wawancara_calon")
        .select(kolomHasil + (angId ? ", angkatan_id" : ""))
        .order("display_order", { ascending: true })
        .order("nama", { ascending: true });
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    // Migrasi hasil belum dijalankan -> tetap bisa baca data lama.
    if (error && /42703|column .*hasil.* does not exist/i.test(String(error.message || error))) {
      const ulang = await DbScope.queryAngkatan((angId) => {
        let q = supa
          .from("wawancara_calon")
          .select(kolomDasar + (angId ? ", angkatan_id" : ""))
          .order("display_order", { ascending: true })
          .order("nama", { ascending: true });
        if (angId) q = q.eq("angkatan_id", angId);
        return q;
      }, angkatanId);
      data = (ulang.data || []).map(r => ({
        ...r, hasil: "", hasil_catatan: "", hasil_diumumkan: false, hasil_kakasuh: "", hasil_updated_at: null,
      }));
      error = ulang.error;
    }
    if (error) throw error;
    const rows = data || [];
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) throw new Error("BUTUH_MIGRASI");
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    throw err;
  }
}
async function getWawancaraPertanyaan(angkatanId) {
  const kunci = "wawancara_tanya";
  try {
    const { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("wawancara_pertanyaan")
        .select("id, teks, urutan, parent_id, aktif, penting, created_at" + (angId ? ", angkatan_id" : ""))
        .order("urutan", { ascending: true })
        .order("id", { ascending: true });
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = (data || []).map(r => ({ ...r, penting: !!r.penting }));
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) throw new Error("BUTUH_MIGRASI");
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    throw err;
  }
}
async function getWawancaraSesi(angkatanId) {
  const kunci = "wawancara_sesi";
  try {
    const { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("wawancara_sesi")
        .select("id, calon_id, status, pewawancara1_id, pewawancara2_id, catatan_akhir, mulai_at, selesai_at, updated_at" + (angId ? ", angkatan_id" : ""))
        .order("updated_at", { ascending: false });
      if (angId) q = q.eq("angkatan_id", angId);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) throw new Error("BUTUH_MIGRASI");
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    throw err;
  }
}
// HASIL WAWANCARA (keputusan lolos/tidak) — disimpan di wawancara_calon.
// Simpan/ubah butuh hak "wawancara" (diverifikasi RPC). Baca publik lewat
// RPC khusus yang cuma mengembalikan kolom aman + baris yang sudah diumumkan.
async function wawancaraHasilSimpan(userId, calonId, hasil, catatan, diumumkan, kakasuh) {
  const { data, error } = await supa.rpc("wawancara_hasil_simpan", {
    p_user_id: userId, p_calon_id: calonId,
    p_hasil: hasil || "", p_catatan: catatan || "",
    p_diumumkan: !!diumumkan, p_kakasuh: kakasuh || "",
  });
  if (error) {
    if (wawancaraButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI_HASIL");
    throw error;
  }
  if (data !== "OK") {
    const pesan = {
      ERR_NO_AUTH: "Kamu tidak punya hak mengatur hasil.",
      ERR_HASIL: "Status hasil tidak valid.",
      ERR_NOT_FOUND: "Calon tidak ditemukan.",
    };
    throw new Error(pesan[data] || ("Gagal menyimpan hasil: " + data));
  }
  try { Cache.del("wawancara_calon"); } catch {}
  try { Cache.del("wawancara_hasil_publik"); } catch {}
  return true;
}

// Template pesan hasil LANJUT/GAGAL (site_content), diedit dari halaman hasil.
async function wawancaraTemplateSimpan(userId, tplLanjut, tplGagal) {
  const { data, error } = await supa.rpc("wawancara_template_simpan", {
    p_user_id: userId, p_tpl_lanjut: tplLanjut || "", p_tpl_gagal: tplGagal || "",
  });
  if (error) {
    if (wawancaraButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI_HASIL");
    throw error;
  }
  if (data !== "OK") {
    throw new Error(data === "ERR_NO_AUTH" ? "Kamu tidak punya hak mengatur template." : ("Gagal menyimpan template: " + data));
  }
  try { Cache.del("site_content"); } catch {}
  return true;
}

async function getWawancaraHasilPublik(angkatanId = null) {
  const kunci = "wawancara_hasil_publik";
  try {
    const params = angkatanId ? { p_angkatan_id: Number(angkatanId) } : {};
    const { data, error } = await supa.rpc("wawancara_hasil_publik", params);
    if (error) throw error;
    const rows = (data || []).map(r => ({ ...r, hasil: r.hasil || "" }));
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) throw new Error("BUTUH_MIGRASI_HASIL");
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    throw err;
  }
}

// Penugasan pewawancara TAK TERBATAS (tabel wawancara_sesi_petugas).
// Migrasi flex belum di-run -> [] (frontend fallback ke kolom lama 1/2).
async function getWawancaraPetugas() {
  const kunci = "wawancara_petugas";
  try {
    const { data, error } = await supa
      .from("wawancara_sesi_petugas")
      .select("sesi_id, user_id");
    if (error) throw error;
    const rows = data || [];
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    return [];
  }
}
async function getWawancaraJawaban(sesiId) {
  const kunci = "wawancara_jawaban_" + sesiId;
  try {
    const { data, error } = await supa
      .from("wawancara_jawaban")
      .select("id, sesi_id, calon_id, pertanyaan_id, pertanyaan_teks, jawaban_teks, is_spontan, updated_by, updated_at")
      .eq("sesi_id", sesiId)
      .order("id", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) throw new Error("BUTUH_MIGRASI");
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    throw err;
  }
}
// Roster senior ringkas buat dropdown petugas (id, nama, jabatan).
async function getOsisUsersRingkas(angkatanId) {
  const defaultAng = angkatanId === undefined || angkatanId === null || Number(angkatanId) === Number(DbScope.angkatanId());
  try {
    const { data, error } = await DbScope.queryAngkatan((angId) => {
      let q = supa
        .from("osis_users")
        .select("id, nama, username, jabatan" + (angId ? ", angkatan_id" : ""))
        .order("nama", { ascending: true });
      if (angId) q = q.or(`angkatan_id.eq.${angId},angkatan_id.is.null`);
      return q;
    }, angkatanId);
    if (error) throw error;
    const rows = data || [];
    if (defaultAng) Cache.set("osis_users_ringkas", rows);
    return rows;
  } catch (err) {
    if (defaultAng && adalahOfflineErr(err)) {
      const c = Cache.get("osis_users_ringkas");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}
async function wawancaraCalonTambah(userId, f) {
  const { data, error } = await supa.rpc("wawancara_calon_tambah", {
    p_user_id: userId, p_nama: f.nama || "", p_kelas: f.kelas || "",
    p_keterangan: f.keterangan || "", p_order: f.order ?? 99,
    p_tanggal: f.tanggal || null,
    p_angkatan_id: DbScope.angkatanId(f.angkatan_id),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("wawancara_calon");
  return data;
}
async function wawancaraCalonUbah(userId, id, f) {
  const { data, error } = await supa.rpc("wawancara_calon_ubah", {
    p_user_id: userId, p_id: id, p_nama: f.nama || "",
    p_kelas: f.kelas ?? null, p_keterangan: f.keterangan ?? null,
    p_order: f.order ?? null, p_tanggal: f.tanggal || null,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("wawancara_calon");
}
async function wawancaraCalonHapus(userId, id) {
  const { data, error } = await supa.rpc("wawancara_calon_hapus", {
    p_user_id: userId, p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("wawancara_calon");
}
async function wawancaraPertanyaanSimpan(userId, id, teks, parentId, urutan, aktif, angkatanId) {
  const { data, error } = await supa.rpc("wawancara_pertanyaan_simpan", {
    p_user_id: userId, p_id: id || null, p_teks: teks || "",
    p_parent_id: parentId || null, p_urutan: urutan ?? null,
    p_aktif: aktif ?? null,
    p_angkatan_id: DbScope.angkatanId(angkatanId),
  });
  if (error) throw error;
  cekId(data);
  Cache.del("wawancara_tanya");
  return data;
}
async function wawancaraPertanyaanSalin(userId, dariAngkatanId, keAngkatanId) {
  const { data, error } = await supa.rpc("wawancara_pertanyaan_salin", {
    p_user_id: userId,
    p_dari_angkatan_id: Number(dariAngkatanId),
    p_ke_angkatan_id: DbScope.angkatanId(keAngkatanId),
  });
  if (error) throw error;
  if (data && data.error) throw new Error(data.error);
  Cache.del("wawancara_tanya");
  return data || { ok: true, disalin: 0, dilewati: 0 };
}
async function wawancaraPertanyaanHapus(userId, id) {
  const { data, error } = await supa.rpc("wawancara_pertanyaan_hapus", {
    p_user_id: userId, p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("wawancara_tanya");
}
async function wawancaraPertanyaanPenting(userId, id, penting) {
  const { data, error } = await supa.rpc("wawancara_pertanyaan_penting", {
    p_user_id: userId, p_id: id, p_penting: !!penting,
  });
  if (error) throw error;
  cekOk(data);
  Cache.del("wawancara_tanya");
}
async function wawancaraSesiPastikan(userId, calonId) {
  const { data, error } = await supa.rpc("wawancara_sesi_pastikan", {
    p_user_id: userId, p_calon_id: calonId,
  });
  if (error) throw error;
  cekId(data);
  return data;
}
// Atur ulang daftar pewawancara sesi (jumlah bebas, minimal 1).
// Variadic: dukung pemanggil lama (uid, sid, pew1, pew2) maupun baru (uid, sid, [ids]).
// RPC baru belum ada (migrasi flex belum di-run) -> fallback RPC lama (2 pertama).
async function wawancaraSesiPetugas(userId, sesiId, a, b) {
  const mentah = Array.isArray(a) ? a : [a, b];
  const arr = (mentah || []).map(v => (v == null || v === "" ? null : parseInt(v, 10)))
    .filter(v => Number.isFinite(v));
  try {
    const { data, error } = await supa.rpc("wawancara_sesi_petugas_set", {
      p_user_id: userId, p_sesi_id: sesiId, p_ids: arr,
    });
    if (error) throw error;
    cekOk(data);
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) {
      const { data, error } = await supa.rpc("wawancara_sesi_petugas", {
        p_user_id: userId, p_sesi_id: sesiId,
        p_pewawancara1_id: arr[0] || null, p_pewawancara2_id: arr[1] || null,
      });
      if (error) throw error;
      cekOk(data);
    } else throw err;
  }
  try { Cache.del("wawancara_petugas"); } catch {}
}
async function wawancaraSesiStatus(userId, sesiId, status) {
  const { data, error } = await supa.rpc("wawancara_sesi_status", {
    p_user_id: userId, p_sesi_id: sesiId, p_status: status,
  });
  if (error) throw error;
  if (data === "ERR_ALUR") throw new Error("Alur status tidak valid.");
  cekOk(data);
}
async function wawancaraSesiCatatan(userId, sesiId, catatan) {
  const { data, error } = await supa.rpc("wawancara_sesi_catatan", {
    p_user_id: userId, p_sesi_id: sesiId, p_catatan: catatan || "",
  });
  if (error) throw error;
  cekOk(data);
}
// Autosave jawaban. Master: (sesiId, pertanyaanId). Spontan: jawabanId null =
// baris baru (kembalikan id-nya), terisi = edit baris itu.
async function wawancaraJawabanSimpan(userId, sesiId, o) {
  const { data, error } = await supa.rpc("wawancara_jawaban_simpan", {
    p_user_id: userId, p_sesi_id: sesiId,
    p_pertanyaan_id: (o && o.pertanyaanId) || null,
    p_pertanyaan_teks: (o && o.pertanyaanTeks) || "",
    p_jawaban_teks: (o && o.jawabanTeks) || "",
    p_is_spontan: !!((o && o.spontan)),
    p_jawaban_id: (o && o.jawabanId) || null,
  });
  if (error) throw error;
  cekId(data);
  return data;
}
async function wawancaraSpontanHapus(userId, jawabanId) {
  const { data, error } = await supa.rpc("wawancara_spontan_hapus", {
    p_user_id: userId, p_jawaban_id: jawabanId,
  });
  if (error) throw error;
  cekOk(data);
}
// Urutan pertanyaan PER SESI (tiap calon bisa beda susunan; bawaan = master).
async function getWawancaraUrutan(sesiId) {
  const kunci = "wawancara_urutan_" + sesiId;
  try {
    const { data, error } = await supa
      .from("wawancara_urutan")
      .select("sesi_id, pertanyaan_id, urutan")
      .eq("sesi_id", sesiId);
    if (error) throw error;
    const rows = data || [];
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) throw new Error("BUTUH_MIGRASI");
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    throw err;
  }
}
async function wawancaraUrutanPastikan(userId, sesiId) {
  const { data, error } = await supa.rpc("wawancara_urutan_pastikan", {
    p_user_id: userId, p_sesi_id: sesiId,
  });
  if (error) throw error;
  cekOk(data);
}
async function wawancaraUrutanAtur(userId, sesiId, ids) {
  const { data, error } = await supa.rpc("wawancara_urutan_atur", {
    p_user_id: userId, p_sesi_id: sesiId, p_ids: ids || [],
  });
  if (error) throw error;
  cekOk(data);
}
// Turunan PER SESI (dibuat pewawancara saat sesi, hanya untuk calon itu).
async function getWawancaraTurunan(sesiId) {
  const kunci = "wawancara_turunan_" + sesiId;
  try {
    const { data, error } = await supa
      .from("wawancara_turunan")
      .select("id, sesi_id, calon_id, parent_id, teks, jawaban_teks, urutan, updated_by, updated_at")
      .eq("sesi_id", sesiId)
      .order("urutan", { ascending: true })
      .order("id", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) throw new Error("BUTUH_MIGRASI");
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    throw err;
  }
}
async function wawancaraTurunanTambah(userId, sesiId, parentId, teks) {
  const { data, error } = await supa.rpc("wawancara_turunan_tambah", {
    p_user_id: userId, p_sesi_id: sesiId, p_parent_id: parentId, p_teks: teks || "",
  });
  if (error) throw error;
  cekId(data);
  return data;
}
async function wawancaraTurunanSimpan(userId, id, teks, jawaban) {
  const { data, error } = await supa.rpc("wawancara_turunan_simpan", {
    p_user_id: userId, p_id: id,
    p_teks: teks === undefined ? null : teks,
    p_jawaban: jawaban === undefined ? null : jawaban,
  });
  if (error) throw error;
  cekOk(data);
}
async function wawancaraTurunanHapus(userId, id) {
  const { data, error } = await supa.rpc("wawancara_turunan_hapus", {
    p_user_id: userId, p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}
// DOKUMENTASI PER CALON (foto/video di R2 prefix dokumen/wawancara-*).
// Baca cache-first (offline); tulis via RPC (hak wawancara / petugas sesi).
async function getWawancaraDokumentasi(sesiId) {
  const kunci = "wawancara_dokumentasi_" + sesiId;
  try {
    const { data, error } = await supa
      .from("wawancara_dokumentasi")
      .select("id, sesi_id, calon_id, file_path, file_type, mime, ukuran_bytes, keterangan, pengunggah, created_by, created_at")
      .eq("sesi_id", sesiId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    wawancaraCacheSimpan(kunci, rows);
    return rows;
  } catch (err) {
    if (wawancaraButuhMigrasi(err)) throw new Error("BUTUH_MIGRASI");
    const c = wawancaraCacheAmbil(kunci);
    if (c) return c;
    throw err;
  }
}
async function wawancaraDokumentasiTambah(userId, sesiId, f) {
  const { data, error } = await supa.rpc("wawancara_dokumentasi_tambah", {
    p_user_id: userId, p_sesi_id: sesiId,
    p_file_path: (f && f.file_path) || "",
    p_file_type: (f && f.file_type) || "",
    p_mime: (f && f.mime) || "",
    p_ukuran: (f && f.ukuran_bytes) || 0,
    p_keterangan: (f && f.keterangan) || "",
    p_pengunggah: (f && f.pengunggah) || "",
  });
  if (error) throw error;
  cekId(data);
  return data;
}
async function wawancaraDokumentasiHapus(userId, id) {
  const { data, error } = await supa.rpc("wawancara_dokumentasi_hapus", {
    p_user_id: userId, p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}
// Nama file R2 untuk dokumentasi wawancara (folder "dokumen" = allowlist
// Worker, tanpa redeploy). Ekstensi dibersihkan agar lolos validasi server.
function pathDokumentasiWawancara(sesiId, file, idx) {
  const mentah = String((file && file.name) || "file").split(".").pop() || "bin";
  const ext = (mentah.replace(/[^a-z0-9]/gi, "") || "bin").slice(0, 8).toLowerCase();
  return `dokumen/wawancara-${sesiId}-${Date.now()}-${idx || 0}.${ext}`;
}

// =========================================================================
// TES & KUIS INTERNAL OSIS (halaman osis/tes.html)
// Semua baca & tulis lewat RPC SECURITY DEFINER agar kunci jawaban tidak
// bocor sebelum selesai. Belum migrasi -> lempar Error("BUTUH_MIGRASI").
// =========================================================================
function tesButuhMigrasi(err) {
  return !!err && String((err && err.message) || err || "").match(
    /BUTUH_MIGRASI|osis_tes|tes_daftar|tes_buka|simpan_tes|submit_tes|relation .* does not exist|schema cache|PGRST202|42883|function .* does not exist/i,
  );
}

function tesCekJson(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;
  if (!data.error) return data;
  const pesan = {
    ERR_NO_AUTH: "Kamu tidak punya kendali atas tes ini.",
    ERR_NOT_FOUND: "Data tes tidak ditemukan.",
    ERR_TES_TUTUP: "Tes sedang tidak aktif / sudah ditutup.",
    ERR_BATAS_WAKTU: "Batas waktu tes ini sudah berakhir.",
    ERR_SUDAH_MENGERJAKAN: "Kamu sudah mengumpulkan tes ini (tidak diizinkan ulang).",
    ERR_SOAL_INVALID: "Format daftar soal tidak valid.",
  };
  throw new Error(pesan[data.error] || ("Gagal memproses tes: " + data.error));
}

async function getTesDaftar(angkatanId = null) {
  const kunci = "tes_daftar_" + (angkatanId ? Number(angkatanId) : "def");
  try {
    const { data, error } = await supa.rpc("tes_daftar", {
      p_user_id: _uid(),
      p_angkatan_id: angkatanId ? Number(angkatanId) : null,
    });
    if (error) {
      if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
      throw error;
    }
    tesCekJson(data);
    const rows = Array.isArray(data) ? data : [];
    Cache.set(kunci, rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get(kunci) || Cache.get("tes_daftar");
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

async function bukaTes(tesId, untukEdit = false) {
  const kunci = "tes_buka_" + Number(tesId) + "_" + (untukEdit ? 1 : 0);
  try {
    const { data, error } = await supa.rpc("tes_buka", {
      p_user_id: _uid(),
      p_tes_id: Number(tesId),
      p_untuk_edit: !!untukEdit,
    });
    if (error) {
      if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
      throw error;
    }
    const res = tesCekJson(data);
    if (res) Cache.set(kunci, res);
    return res;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get(kunci);
      if (c) return c;
    }
    throw err;
  }
}

async function simpanTes(f) {
  const { data, error } = await supa.rpc("simpan_tes", {
    p_user_id: _uid(),
    p_id: f && f.id ? Number(f.id) : null,
    p_judul: (f && f.judul) || "",
    p_deskripsi: (f && f.deskripsi) || "",
    p_kategori: (f && f.kategori) || "",
    p_status: (f && f.status) || "draft",
    p_pengaturan: (f && f.pengaturan) || {},
    p_soal: f && "soal" in f ? f.soal : null,
    p_angkatan_id: DbScope.angkatanId(f && f.angkatan_id),
    p_global: !!(f && f.global),
  });
  if (error) {
    if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
    throw error;
  }
  const res = tesCekJson(data);
  Cache.delPrefix("tes_");
  return res;
}

async function hapusTes(id) {
  const { data, error } = await supa.rpc("hapus_tes", {
    p_user_id: _uid(),
    p_id: Number(id),
  });
  if (error) {
    if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
    throw error;
  }
  cekOk(data);
  Cache.delPrefix("tes_");
}

async function submitTes(tesId, jawaban, mulaiAt = null) {
  const { data, error } = await supa.rpc("submit_tes", {
    p_user_id: _uid(),
    p_tes_id: Number(tesId),
    p_jawaban: jawaban || {},
    p_mulai_at: mulaiAt || null,
  });
  if (error) {
    if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
    throw error;
  }
  const res = tesCekJson(data);
  Cache.delPrefix("tes_");
  return res;
}

async function getTesHasilList(tesId) {
  const kunci = "tes_hasil_list_" + Number(tesId);
  try {
    const { data, error } = await supa.rpc("tes_hasil_list", {
      p_user_id: _uid(),
      p_tes_id: Number(tesId),
    });
    if (error) {
      if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
      throw error;
    }
    tesCekJson(data);
    const rows = Array.isArray(data) ? data : [];
    Cache.set(kunci, rows);
    return rows;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get(kunci);
      if (Array.isArray(c)) return c;
    }
    throw err;
  }
}

async function getTesHasilDetail(hasilId) {
  const kunci = "tes_hasil_det_" + Number(hasilId);
  try {
    const { data, error } = await supa.rpc("tes_hasil_detail", {
      p_user_id: _uid(),
      p_hasil_id: Number(hasilId),
    });
    if (error) {
      if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
      throw error;
    }
    const res = tesCekJson(data);
    if (res) Cache.set(kunci, res);
    return res;
  } catch (err) {
    if (adalahOfflineErr(err)) {
      const c = Cache.get(kunci);
      if (c) return c;
    }
    throw err;
  }
}

async function koreksiTes(hasilId, koreksi, catatan = "", selesai = true) {
  const { data, error } = await supa.rpc("koreksi_tes", {
    p_user_id: _uid(),
    p_hasil_id: Number(hasilId),
    p_koreksi: koreksi || {},
    p_catatan: catatan || "",
    p_selesai: !!selesai,
  });
  if (error) {
    if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
    throw error;
  }
  const res = tesCekJson(data);
  Cache.delPrefix("tes_");
  return res;
}

async function hapusTesHasil(hasilId) {
  const { data, error } = await supa.rpc("hapus_tes_hasil", {
    p_user_id: _uid(),
    p_hasil_id: Number(hasilId),
  });
  if (error) {
    if (tesButuhMigrasi(error)) throw new Error("BUTUH_MIGRASI");
    throw error;
  }
  cekOk(data);
  Cache.delPrefix("tes_");
}

// Kompres gambar di browser biar <1MB sebelum upload
// - resize max 1920px, iterative quality 0.85 -> 0.4
async function compressImage(file, maxMB = 0.95, maxDim = 1920) {
  if (!file.type.startsWith("image/")) return file;
  // kalau udah kecil dan dimensi ga gede, skip
  if (file.size <= maxMB * 1024 * 1024) {
    // cek dimensi tetep, kalo kecil skip biar cepet
    try {
      const bmp = await createImageBitmap(file);
      if (bmp.width <= maxDim && bmp.height <= maxDim) {
        bmp.close && bmp.close();
        return file;
      }
      bmp.close && bmp.close();
    } catch {}
  }

  const loadImg = () =>
    new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        res(img);
      };
      img.onerror = (e) => {
        URL.revokeObjectURL(url);
        rej(e);
      };
      img.src = url;
    });

  let img;
  try {
    img = await loadImg();
  } catch {
    return file;
  }

  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  w = Math.round(w * scale);
  h = Math.round(h * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  // PNG transparan -> kasih background putih biar JPEG ga hitam
  if (file.type === "image/png") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);

  const toBlob = (q, type) =>
    new Promise((res) => canvas.toBlob((b) => res(b), type, q));

  // coba JPEG dulu (paling efisien), kalo PNG kecil dan butuh transparansi tetep JPEG aja gapapa
  let targetType =
    file.type === "image/png" && file.size > 1024 * 1024
      ? "image/jpeg"
      : file.type;
  if (targetType !== "image/jpeg" && targetType !== "image/webp")
    targetType = "image/jpeg";

  let quality = 0.85;
  let blob = await toBlob(quality, targetType);
  // turunin quality kalo masih kegedean
  while (blob && blob.size > maxMB * 1024 * 1024 && quality > 0.42) {
    quality -= 0.12;
    blob = await toBlob(quality, targetType);
  }
  // kalo masih kegedean, kecilin dimensi lagi 15% dan coba lagi sekali
  if (blob && blob.size > maxMB * 1024 * 1024) {
    const w2 = Math.round(w * 0.75);
    const h2 = Math.round(h * 0.75);
    canvas.width = w2;
    canvas.height = h2;
    if (file.type === "image/png") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w2, h2);
    }
    ctx.drawImage(img, 0, 0, w2, h2);
    blob = await toBlob(0.72, targetType);
  }
  if (!blob) return file;
  if (blob.size >= file.size) return file; // kompres malah gede, pake asli
  return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
    type: targetType,
    lastModified: Date.now(),
  });
}

// Thumb kecil buat grid (default sisi panjang 400px, q 0.68 -> ~30-60KB).
async function buatThumbVideo(file, maxDim = 400, quality = 0.68) {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  try {
    const siap = await new Promise((res) => {
      let selesai = false;
      const tutup = (ok) => { if (!selesai) { selesai = true; res(ok); } };
      const timer = setTimeout(() => tutup(false), 6000);
      v.onloadeddata = () => {
        const target = (v.duration && isFinite(v.duration) && v.duration > 0.2) ? Math.min(0.5, v.duration * 0.1) : 0;
        if (target > 0) {
          v.onseeked = () => { clearTimeout(timer); tutup(true); };
          try { v.currentTime = target; } catch { clearTimeout(timer); tutup(true); }
        } else {
          clearTimeout(timer);
          tutup(true);
        }
      };
      v.onerror = () => { clearTimeout(timer); tutup(false); };
      v.src = url;
    });
    if (!siap || !v.videoWidth || !v.videoHeight) return null;
    const scale = Math.min(1, maxDim / Math.max(v.videoWidth, v.videoHeight));
    const w = Math.max(1, Math.round(v.videoWidth * scale));
    const h = Math.max(1, Math.round(v.videoHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(v, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (!blob) return null;
    return new File([blob], String(file.name || "video").replace(/\.[^.]+$/, "-thumb.jpg"), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return null;
  } finally {
    try { URL.revokeObjectURL(url); } catch {}
    try { v.removeAttribute("src"); v.load(); } catch {}
  }
}

// Return File thumb atau null (bukan media / gagal / foto aslinya sudah kecil).
async function buatThumb(file, maxDim = 400, quality = 0.68) {
  try {
    if (!file || !file.type) return null;
    if (String(file.type).startsWith("video/")) return await buatThumbVideo(file, maxDim, quality);
    if (!String(file.type).startsWith("image/")) return null;
    const url = URL.createObjectURL(file);
    let img = null;
    try {
      img = await new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = url;
      });
    } finally {
      try { URL.revokeObjectURL(url); } catch {}
    }
    if (!img) return null;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (!w || !h) return null;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    if (scale >= 1) return null; // sudah <= maxDim, thumb terpisah mubazir
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (file.type === "image/png") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (!blob) return null;
    return new File([blob], String(file.name || "foto").replace(/\.[^.]+$/, "-thumb.jpg"), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return null;
  }
}

// Muat assets/js/services/compress-video.js on-demand (halaman selain index.html yang tidak
// include tag-nya). Path dihitung dari lokasi core/db.js sendiri biar benar untuk
// "assets/js/..." maupun "../assets/js/...".
function pastikanCompressVideo() {
  if (typeof compressVideo === "function") return Promise.resolve(true);
  var src = "";
  try {
    var daftar = document.getElementsByTagName("script");
    for (var i = 0; i < daftar.length; i++) {
      var s = daftar[i].getAttribute("src") || "";
      if (/(^|\/)db\.js(\?|#|$)/.test(s)) { src = s; break; }
    }
  } catch (e) {}
  var url = src
    ? src.replace(/(^|\/)core\/db\.js(\?|#|$).*/, "$1services/compress-video.js?v=8")
    : "assets/js/services/compress-video.js?v=8";
  return new Promise(function (res, rej) {
    try {
      var el = document.createElement("script");
      el.src = url;
      el.async = true;
      el.onload = function () { res(typeof compressVideo === "function"); };
      el.onerror = function () { rej(new Error("gagal muat compress-video.js")); };
      document.head.appendChild(el);
    } catch (e) {
      rej(e);
    }
  });
}

// Upload thumb pendamping (-thumb.jpg) via presign. Best-effort: gagal
// (mis. upload publik tanpa login — polanya tak lolos) -> diam saja,
// grid otomatis fallback ke full via thumbBentoPath().
async function unggahThumbR2(fileFull, key) {
  try {
    const thumb = await buatThumb(fileFull);
    if (!thumb || !thumb.size) return;
    const keyThumb = pathThumb(key);
    if (!keyThumb || keyThumb === key) return;
    const pres = await r2MintaPresign("put", keyThumb, "image/jpeg");
    const up = await fetch(pres.url, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
      body: thumb,
    });
    if (!up.ok) console.warn("upload thumb gagal (" + up.status + "):", keyThumb);
  } catch (e) {
    console.warn("thumb gagal, lewati:", e);
  }
}

async function uploadFotoStorage(file, path, opts) {
  let toUpload = file;
  if (file && file.type && file.type.startsWith("image/")) {
    try {
      toUpload = await compressImage(file);
    } catch (e) {
      console.warn("compress gagal, pakai asli:", e);
    }
  } else if (file && file.type && file.type.startsWith("video/")) {
    // Preferensi pengguna (Pengaturan > Media): default native, FFmpeg
    // hanya kalau dipilih. compressVideo() selalu fallback ke asli kalau
    // gagal — upload tetap jalan.
    try {
      if (typeof compressVideo !== "function") {
        try {
          await pastikanCompressVideo();
        } catch (e) {
          console.warn("compress-video.js tidak termuat, pakai asli:", e);
        }
      }
      if (typeof compressVideo === "function") {
        toUpload = await compressVideo(file, { onProgress: opts && opts.onCompress });
      }
    } catch (e) {
      if (e && e.batalKompres) throw e; // user batalin = file ini tidak jadi upload
      console.warn("compress video gagal, pakai asli:", e);
    }
  }
  const key = String(path).replace(/^\/+/, "");
  // Jalur utama: presigned PUT langsung browser -> R2.
  if (r2Aktif()) {
    const tipe = (toUpload && toUpload.type) || (file && file.type) || "application/octet-stream";
    const pres = await r2MintaPresign("put", key, tipe);
    // Lewat UploadManager (XHR) biar ada progress persen + chip background.
    // Fallback fetch kalau manager belum ke-load (halaman tanpa upload.js).
    if (typeof UploadManager !== "undefined" && UploadManager.putXHR) {
      const label = (opts && opts.label) || (file && file.name) || key;
      const onDone = (opts && typeof opts.onDone === "function") ? opts.onDone : null;
      await UploadManager.putXHR(pres.url, toUpload, tipe, { label, name: file && file.name, path: key, onDone });
      await unggahThumbR2(toUpload, key);
      return key;
    }
    const up = await fetch(pres.url, {
      method: "PUT",
      headers: { "Content-Type": tipe },
      body: toUpload,
    });
    if (!up.ok) throw new Error(`Upload R2 gagal (${up.status})`);
    await unggahThumbR2(toUpload, key);
    return key;
  }
  // Fallback legacy (sebelum Worker live): bucket Supabase lama.
  // kalau path masih .png tapi file jadi jpeg, biarin aja - storage ga ngecek ekstensi
  const { error } = await supa.storage
    .from(STORAGE_BUCKET)
    .upload(key, toUpload, { upsert: true, cacheControl: "3600" });
  if (error) throw error;
  try {
    const thumb = await buatThumb(toUpload);
    if (thumb && thumb.size) {
      await supa.storage.from(STORAGE_BUCKET)
        .upload(pathThumb(key), thumb, { upsert: true, cacheControl: "3600" });
    }
  } catch {}
  return key;
}

async function hapusFotoStorage(path) {
  if (!path) return;
  const key = String(path).replace(/^\/+/, "");
  if (r2Aktif()) {
    const pres = await r2MintaPresign("delete", key);
    const del = await fetch(pres.url, { method: "DELETE" });
    // 404 = file memang sudah tidak ada, anggap sukses biar data DB tetap bisa dibersihkan.
    if (!del.ok && del.status !== 404) throw new Error(`Hapus R2 gagal (${del.status})`);
    // Thumb pendamping ikut dihapus (best-effort).
    try {
      const keyThumb = pathThumb(key);
      if (keyThumb && keyThumb !== key) {
        const presT = await r2MintaPresign("delete", keyThumb);
        await fetch(presT.url, { method: "DELETE" });
      }
    } catch {}
    return;
  }
  const { error } = await supa.storage.from(STORAGE_BUCKET).remove([key]);
  if (error) throw error;
}
