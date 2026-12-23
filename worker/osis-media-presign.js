// =========================================================================
// WORKER: osis-media-presign — penerbit presigned URL R2 untuk frontend statis
// Arsitektur: browser -> Worker (/presign, validasi + allowlist folder)
// -> dapat URL PUT/DELETE -> browser upload langsung ke R2.
// Secret (R2 + service_role) TIDAK PERNAH ke frontend. Baca publik via domain R2.
//
// AUTH (login app = Supabase Auth, dipetakan ke osis_users via kolom auth_id):
// - PUT formulir/f-<id>-<ts>.<ext>: PUBLIK (responden form tanpa login).
// - Lainnya: JWT valid + auth_id terlink ke osis_users. Akun liar hasil
//   signUp bebas = 403. Hak per modul dicek RPC masing-masing saat simpan.
//
// DEPLOY (sekali):
//   1. R2: buat bucket (mis. osis-media), pasang custom domain
//      (mis. https://media.osistarpanone.my.id), atur CORS:
//      AllowOrigin=https://osistarpanone.my.id,
//      AllowMethods=GET,PUT,DELETE,HEAD, AllowHeaders=Content-Type.
//   2. R2 API token (S3-compatible): simpan sebagai secret worker.
//   3. cd worker && npx wrangler secret put R2_ACCESS_KEY (dst, lihat
//      wrangler.toml) && npx wrangler deploy
//   4. Isi R2_PRESIGN_URL di assets/js/core/config.js dengan URL worker ini + /presign.
// =========================================================================

// Folder yang boleh ditulis/dihapus — SAMA dengan folder di bucket lama
// osis-foto, plus "moments" (halaman Moments, migrasi-moments.sql)
// dan "feed" (halaman Feed, migrasi-feed.sql).
// Key R2 dipertahankan identik (gallery/xxx.jpg) agar isi DB
// (path relatif) tidak perlu diubah.
const FOLDER_BOLEH = new Set([
  "gallery", "web", "angkatan", "prestasi", "kegiatan", "agenda",
  "profil", "anggota", "pengurus", "sekbid", "pimpinan", "notulensi", "proker",
  "program", "dokumen", "kas", "evaluasi", "formulir", "polling", "poster",
  "moments", "feed", "arsip", "informasi", "pelantikan",
]);

// Tipe konten yang boleh diupload. Tolak executable/script.
const CONTENT_BOLEH = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "application/pdf",
  "video/mp4", "video/webm", "video/quicktime", "video/x-m4v",
  "audio/mpeg", "audio/mp4", "audio/webm",
  // Dokumen kantor & arsip
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/vnd.oasis.opendocument.presentation",
  "application/rtf", "text/rtf",
  "text/csv", "text/tab-separated-values", "text/plain", "text/markdown",
  "application/json", "application/xml", "text/xml",
  "application/zip", "application/x-zip-compressed",
  "application/vnd.rar", "application/x-rar-compressed",
  "application/x-7z-compressed", "application/x-tar", "application/gzip",
]);

const UMUR_PRESIGN_DETIK = 90;
const MAKS_PATH = 512;

function originBoleh(origin, env) {
  if (!origin || origin === "null") return true; // "null" = dibuka via file:// saat testing lokal
  const daftar = String(env.ALLOWED_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (daftar.length === 0 || daftar.includes("*") || daftar.includes(origin)) return true;
  let host = "";
  try {
    host = new URL(origin).hostname;
  } catch {
    return false;
  }
  // localhost / 127.0.0.1 (port berapa pun) selalu boleh — buat testing lokal.
  if (host === "localhost" || host === "127.0.0.1") return true;
  // Skema lain (http vs https) atau subdomain dari domain yang sama tetap boleh.
  return daftar.some((d) => {
    try {
      const h = new URL(d).hostname;
      return host === h || host.endsWith("." + h);
    } catch {
      return false;
    }
  });
}

function corsHeaders(env, req) {
  const origin = req.headers.get("Origin") || "";
  const boleh = originBoleh(origin, env);
  return {
    "Access-Control-Allow-Origin": boleh ? (origin || "*") : "",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function jsonResponse(obj, status, env, req) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(env, req) },
  });
}

function validasiPath(path) {
  if (typeof path !== "string" || !path || path.length > MAKS_PATH) return false;
  if (path.startsWith("/") || path.includes("..") || path.includes("\\")) return false;
  const seg = path.split("/");
  if (seg.length < 2) return false; // wajib folder/namafile
  if (!FOLDER_BOLEH.has(seg[0])) return false;
  if (seg.some((s) => !s || s === "." || s === "..")) return false;
  return /^[A-Za-z0-9._\/-]+$/.test(path);
}

// --- Minimal SigV4 (Web Crypto, tanpa dependensi) untuk presign S3/R2 ---
function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toHex(d);
}

async function hmacBytes(keyBuf, text) {
  const k = await crypto.subtle.importKey("raw", keyBuf, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text)));
}

async function signingKey(secret, dateStamp, region, service) {
  const kDate = await hmacBytes(new TextEncoder().encode("AWS4" + secret), dateStamp);
  const kRegion = await hmacBytes(kDate, region);
  const kService = await hmacBytes(kRegion, service);
  return hmacBytes(kService, "aws4_request");
}

function encodeKey(key) {
  return key.split("/").map((s) => encodeURIComponent(s)).join("/");
}

// Presign GET/PUT/DELETE tanpa signed content-type (pakai UNSIGNED-PAYLOAD)
// supaya browser bebas kirim Content-Type apa pun yang diizinkan.
async function presignUrl({ method, endpoint, bucket, key, accessKey, secretKey, region, expiresIn }) {
  const ep = new URL(endpoint);
  const host = ep.host;
  const canonicalUri = "/" + bucket + "/" + encodeKey(key);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z"; // YYYYMMDDTHHMMSSZ
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const params = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${accessKey}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expiresIn),
    "X-Amz-SignedHeaders": "host",
  });
  const sortedQuery = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
  const canonicalHeaders = `host:${host}\n`;
  const payloadHash = "UNSIGNED-PAYLOAD";
  const canonicalRequest = [method, canonicalUri, sortedQuery, canonicalHeaders, "host", payloadHash].join("\n");
  const hashedCanonical = await sha256Hex(canonicalRequest);
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, hashedCanonical].join("\n");
  const key2 = await signingKey(secretKey, dateStamp, region, "s3");
  const k = await crypto.subtle.importKey("raw", key2, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = toHex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(stringToSign)));
  return `${endpoint.replace(/\/$/, "")}${canonicalUri}?${sortedQuery}&X-Amz-Signature=${sig}`;
}

// Hapus objek langsung dari Worker (SigV4 header auth), bukan presigned URL,
// supaya tidak bergantung CORS/preflight browser ke endpoint S3 R2.
async function hapusObjectR2(env, key) {
  const ep = String(env.R2_ENDPOINT).replace(/\/$/, "");
  const host = new URL(ep).host;
  const bucket = env.R2_BUCKET;
  const region = env.R2_REGION || "auto";
  const canonicalUri = "/" + bucket + "/" + encodeKey(key);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const payloadHash = await sha256Hex("");
  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    "DELETE",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const hashedCanonical = await sha256Hex(canonicalRequest);
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    hashedCanonical,
  ].join("\n");
  const keyBuf = await signingKey(env.R2_SECRET_KEY, dateStamp, region, "s3");
  const sig = toHex(await hmacBytes(keyBuf, stringToSign));
  return fetch(`${ep}${canonicalUri}`, {
    method: "DELETE",
    headers: {
      "x-amz-date": amzDate,
      "x-amz-content-sha256": payloadHash,
      "Authorization": `AWS4-HMAC-SHA256 Credential=${env.R2_ACCESS_KEY}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`,
    },
  });
}

// Salin objek langsung di dalam R2 (server-side CopyObject via SigV4 header auth).
// 0 bandwidth ke browser — cepat untuk file besar sekalipun.
async function copyObjectR2(env, sourceKey, destKey) {
  const ep = String(env.R2_ENDPOINT).replace(/\/$/, "");
  const host = new URL(ep).host;
  const bucket = env.R2_BUCKET;
  const region = env.R2_REGION || "auto";
  const canonicalUri = "/" + bucket + "/" + encodeKey(destKey);
  const copySource = "/" + bucket + "/" + encodeKey(sourceKey);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const payloadHash = await sha256Hex("");
  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-copy-source:${copySource}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-copy-source;x-amz-date";
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const hashedCanonical = await sha256Hex(canonicalRequest);
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    hashedCanonical,
  ].join("\n");
  const keyBuf = await signingKey(env.R2_SECRET_KEY, dateStamp, region, "s3");
  const sig = toHex(await hmacBytes(keyBuf, stringToSign));
  return fetch(`${ep}${canonicalUri}`, {
    method: "PUT",
    headers: {
      "x-amz-date": amzDate,
      "x-amz-content-sha256": payloadHash,
      "x-amz-copy-source": copySource,
      "Authorization": `AWS4-HMAC-SHA256 Credential=${env.R2_ACCESS_KEY}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`,
    },
  });
}

// Upload jawaban form publik (responden tanpa login) memakai path berpola
// formulir/f-<idform>-<timestamp>.<ext> — SATU-SATUNYA presign publik (PUT saja).
// Hapus di folder itu + semua folder lain wajib JWT + akun OSIS + punya hak.
const POLA_PUBLIK = /^formulir\/f-\d+-\d+\.[a-z0-9]+$/;

// Validasi JWT via Supabase Auth API. return {state, authUserId}.
// state: "ok" | "tanpa-token" | "token-basi"
async function jwtValid(env, req) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ") || auth.length < 20) return { state: "tanpa-token", authUserId: null };
  try {
    // Validasi via Supabase Auth API — tanpa perlu JWT secret di Worker.
    const r = await fetch(`${String(env.SUPABASE_URL).replace(/\/$/, "")}/auth/v1/user`, {
      headers: {
        "apikey": env.SUPABASE_ANON_KEY,
        "Authorization": auth,
      },
    });
    if (!r.ok) return { state: "token-basi", authUserId: null };
    const me = await r.json();
    return { state: "ok", authUserId: (me && me.id) || null };
  } catch {
    return { state: "token-basi", authUserId: null };
  }
}

// Cek akun OSIS terlink (pakai service_role, tetap di Worker).
// Syarat upload = linked saja (ada baris osis_users untuk auth_id ini).
// Alasan: hak per modul (mis. agenda sekbid sendiri) dimengerti RPC
// masing-masing, bukan Worker — file yatim tanpa baris data tidak berdampak.
// return osis user id (>0) atau 0 = tidak berhak.
async function cekHakOsis(env, authUserId) {
  if (!authUserId || !env.SUPABASE_SERVICE_KEY) return 0;
  try {
    const base = String(env.SUPABASE_URL).replace(/\/$/, "");
    const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY };
    const r1 = await fetch(`${base}/rest/v1/osis_users?auth_id=eq.${authUserId}&select=id`, { headers: h });
    if (!r1.ok) return 0;
    const arr = await r1.json();
    const osisId = arr && arr[0] && arr[0].id;
    return osisId || 0; // JWT valid tapi bukan anggota OSIS (pendaftar liar) = 0
  } catch {
    return 0;
  }
}

// Cek hak modul OSIS via RPC osis_bisa (service_role meneruskan p_user_id).
async function cekBisaHalaman(env, osisId, halaman) {
  if (!osisId || !halaman || !env.SUPABASE_SERVICE_KEY) return false;
  try {
    const base = String(env.SUPABASE_URL).replace(/\/$/, "");
    const r = await fetch(`${base}/rest/v1/rpc/osis_bisa`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_KEY,
        Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_user_id: osisId, p_halaman: halaman }),
    });
    if (!r.ok) return false;
    return (await r.json()) === true;
  } catch {
    return false;
  }
}

async function cekBisaKalender(env, osisId, sekbidId) {
  if (!osisId || !env.SUPABASE_SERVICE_KEY) return false;
  try {
    const base = String(env.SUPABASE_URL).replace(/\/$/, "");
    const r = await fetch(`${base}/rest/v1/rpc/osis_bisa_kalender`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_KEY,
        Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_user_id: osisId, p_sekbid_id: sekbidId ?? null }),
    });
    if (!r.ok) return false;
    return (await r.json()) === true;
  } catch {
    return false;
  }
}

async function ambilTargetKeysKalender(env, angkatanId, sekbidId) {
  if (!env.SUPABASE_SERVICE_KEY) return null;
  try {
    const base = String(env.SUPABASE_URL).replace(/\/$/, "");
    const r = await fetch(`${base}/rest/v1/rpc/kalender_target_push_keys`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_KEY,
        Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_angkatan_id: angkatanId ?? null,
        p_sekbid_id: sekbidId ?? null,
      }),
    });
    if (!r.ok) return null;
    const arr = await r.json();
    return Array.isArray(arr) ? new Set(arr.map((x) => String(x || ""))) : null;
  } catch {
    return null;
  }
}

const FOLDER_KE_HALAMAN = {
  gallery: ["galeri"],
  kegiatan: ["kegiatan"],
  pelantikan: ["kegiatan"],
  arsip: ["arsip"],
  prestasi: ["prestasi"],
  poster: ["poster"],
  polling: ["polling"],
  kas: ["keuangan"],
  keuangan: ["keuangan"],
  notulensi: ["notulensi"],
  proker: ["proker"],
  evaluasi: ["evaluasi"],
  formulir: ["formulir"],
  pimpinan: ["site", "pengurus"],
  angkatan: ["site", "pengurus"],
  sekbid: ["site", "pengurus"],
  web: ["site"],
  moments: ["site", "galeri"],
  anggota: ["anggota"],
  program: ["program"],
  informasi: ["informasi"],
};

async function cekHakPath(env, osisId, path, op) {
  if (!osisId) return false;
  const seg = String(path || "").split("/");
  const folder = seg[0] || "";
  // Folder milik pribadi / terbuka untuk seluruh pengurus OSIS:
  if (folder === "profil" || folder === "feed" || folder === "agenda") return true;
  // pengurus/*: tambah/edit pengurus butuh hak site/pengurus/anggota, kecuali PUT biodata sendiri
  if (folder === "pengurus") {
    if (op === "put") return true;
    return (await cekBisaHalaman(env, osisId, "site"))
      || (await cekBisaHalaman(env, osisId, "pengurus"))
      || (await cekBisaHalaman(env, osisId, "anggota"));
  }
  // dokumen/*: dipakai halaman dokumen & dokumentasi wawancara (dokumen/wawancara-*)
  if (folder === "dokumen") {
    if (/^dokumen\/wawancara-\d+-/i.test(path)) return true;
    return await cekBisaHalaman(env, osisId, "dokumen");
  }
  const daftar = FOLDER_KE_HALAMAN[folder];
  if (!daftar) return false;
  for (const h of daftar) {
    if (await cekBisaHalaman(env, osisId, h)) return true;
  }
  return false;
}
// Cek super admin (tabel osis_super_admins, kolom username).
// return true kalau username OSIS pengirim terdaftar sebagai super admin.
async function cekSuper(env, authUserId) {
  if (!authUserId || !env.SUPABASE_SERVICE_KEY) return false;
  try {
    const base = String(env.SUPABASE_URL).replace(/\/$/, "");
    const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY };
    const r1 = await fetch(`${base}/rest/v1/osis_users?auth_id=eq.${authUserId}&select=username`, { headers: h });
    if (!r1.ok) return false;
    const arr = await r1.json();
    const uname = arr && arr[0] && String(arr[0].username || "").trim();
    if (!uname) return false;
    const r2 = await fetch(`${base}/rest/v1/osis_super_admins?username=eq.${encodeURIComponent(uname)}&select=username`, { headers: h });
    if (!r2.ok) return false;
    const arr2 = await r2.json();
    return Array.isArray(arr2) && arr2.length > 0;
  } catch {
    return false;
  }
}

// =========================================================================
// WEB PUSH (/push-kirim) — kirim notif ke HP subscriber (PWA).
// Secret baru (npx wrangler secret put ...):
//   VAPID_PUBLIC  (65-byte uncompressed P-256, base64url, 87 char)
//   VAPID_PRIVATE (32-byte, base64url, 43 char)
//   VAPID_SUBJECT (mailto:..., default mailto:admin@osistarpanone.my.id)
// Enkripsi: RFC8291 aes128gcm (ECDH P-256 + HKDF-SHA256 + AES-GCM), tanpa deps.
// =========================================================================

function b64uKeBytes(s) {
  s = String(s || "").trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesKeB64u(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hkdfExtract(salt, ikm) {
  const key = await crypto.subtle.importKey("raw", salt, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, ikm);
  return new Uint8Array(sig);
}

async function hkdfExpand(prk, info, len) {
  const key = await crypto.subtle.importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const out = [];
  let prev = new Uint8Array(0);
  let i = 1;
  while (out.length * 32 < len) {
    const data = new Uint8Array(prev.length + info.length + 1);
    data.set(prev, 0);
    data.set(info, prev.length);
    data[data.length - 1] = i;
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, data));
    out.push(sig);
    prev = sig;
    i++;
    if (i > 10) break;
  }
  const flat = new Uint8Array(out.reduce((a, c) => a + c.length, 0));
  let o = 0;
  for (const c of out) { flat.set(c, o); o += c.length; }
  return flat.slice(0, len);
}

// JWT VAPID (ES256) untuk satu push-service origin (aud = https://fcm.googleapis.com).
async function vapidJwt(asalPush, env) {
  const pub = b64uKeBytes(env.VAPID_PUBLIC);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("VAPID_PUBLIC salah format.");
  const x = bytesKeB64u(pub.slice(1, 33));
  const y = bytesKeB64u(pub.slice(33, 65));
  const jwk = { kty: "EC", crv: "P-256", x, y, d: String(env.VAPID_PRIVATE).trim() };
  const kunci = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = bytesKeB64u(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const sub = String(env.VAPID_SUBJECT || "mailto:admin@osistarpanone.my.id");
  const pay = bytesKeB64u(new TextEncoder().encode(JSON.stringify({ aud: asalPush, exp, sub })));
  const data = new TextEncoder().encode(head + "." + pay);
  const raw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, kunci, data));
  const sig = bytesKeB64u(signatureKeRaw(raw));
  return head + "." + pay + "." + sig;
}

// Samakan format tanda tangan ECDSA ke raw r||s (64 byte) untuk JWT.
// Beda runtime beda format: browser & workerd = DER ASN.1 (70-72 byte),
// Node.js = P1363 mentah (64 byte). Terima keduanya biar benar di mana pun.
function signatureKeRaw(sig) {
  const der = sig instanceof Uint8Array ? sig : new Uint8Array(sig);
  if (der.length === 64) return der.slice();
  if (der.length < 70 || der.length > 72 || der[0] !== 0x30) {
    throw new Error("Format tanda tangan tak dikenal (" + der.length + " byte).");
  }
  let o = 2; // skip 0x30 len
  if (der[1] & 0x80) o = 2 + (der[1] & 0x7f);
  if (der[o] !== 0x02) throw new Error("DER R tak dikenal.");
  o += 1;
  const lenR = der[o]; o += 1;
  let r = der.slice(o, o + lenR); o += lenR;
  if (der[o] !== 0x02) throw new Error("DER S tak dikenal.");
  o += 1;
  const lenS = der[o]; o += 1;
  const s = der.slice(o, o + lenS);
  const pad = (b) => {
    let x = b instanceof Uint8Array ? b : new Uint8Array(b);
    while (x.length > 32) x = x.slice(x.length - 32);
    if (x.length < 32) {
      const y = new Uint8Array(32);
      y.set(x, 32 - x.length);
      return y;
    }
    return x.slice(-32);
  };
  const out = new Uint8Array(64);
  out.set(pad(r), 0); out.set(pad(s), 32);
  return out;
}

// Enkripsi payload untuk satu subscription (RFC8291 aes128gcm, 1 record).
async function enkripsiPush(p256dhB64, authB64, payloadBytes) {
  const clientPub = b64uKeBytes(p256dhB64);
  const auth = b64uKeBytes(authB64);
  if (clientPub.length !== 65 || auth.length !== 16) throw new Error("Subscription key salah.");
  const clientKey = await crypto.subtle.importKey("raw", clientPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const ephPubRaw = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: clientKey }, eph.privateKey, 256));
  const prk1 = await hkdfExtract(auth, shared);
  const infoTeks = new TextEncoder().encode("WebPush: info\0");
  const keyInfo = new Uint8Array(infoTeks.length + 65 + 65);
  keyInfo.set(infoTeks, 0);
  keyInfo.set(clientPub, infoTeks.length);
  keyInfo.set(ephPubRaw, infoTeks.length + 65);
  const ikm2 = await hkdfExpand(prk1, keyInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk2 = await hkdfExtract(salt, ikm2);
  const cekInfo = new TextEncoder().encode("Content-Encoding: aes128gcm\0");
  const nonceInfo = new TextEncoder().encode("Content-Encoding: nonce\0");
  const cek = await hkdfExpand(prk2, cekInfo, 16);
  const nonce = await hkdfExpand(prk2, nonceInfo, 12);
  // Plaintext: payload + delimiter 0x02 (single record, tanpa padding tambahan)
  const plain = new Uint8Array(payloadBytes.length + 1);
  plain.set(payloadBytes, 0);
  plain[payloadBytes.length] = 2;
  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, plain));
  // Body: salt(16) + rs(4, BE 4096) + idlen(1)=65 + ephPub(65) + ciphertext
  const body = new Uint8Array(16 + 4 + 1 + 65 + ct.length);
  body.set(salt, 0);
  body[16] = 0; body[17] = 0; body[18] = 16; body[19] = 0; // rs = 4096
  body[20] = 65;
  body.set(ephPubRaw, 21);
  body.set(ct, 21 + 65);
  return body;
}

const PUSH_HOST_SUFFIX_BOLEH = [
  "googleapis.com",
  "google.com",
  "mozilla.com",
  "push.apple.com",
  "windows.com",
  "notify.windows.com",
];

function endpointPushValid(epUrl) {
  if (!epUrl || epUrl.protocol !== "https:") return false;
  const h = String(epUrl.hostname || "").toLowerCase();
  return PUSH_HOST_SUFFIX_BOLEH.some((suf) => h === suf || h.endsWith("." + suf));
}

const PUSH_BATCH_DEFAULT = 35;
const PUSH_BATCH_MAX = 38;
const PUSH_FETCH_LIMIT = 1000;

const FCM_NATIVE_PREFIX = "https://fcm-native.osistarpanone.internal/token/";

function ekstrakFcmToken(endpoint) {
  const s = String(endpoint || "").trim();
  if (!s.startsWith(FCM_NATIVE_PREFIX)) return "";
  const tok = s.slice(FCM_NATIVE_PREFIX.length).trim();
  return tok.length >= 20 ? tok : "";
}

function parseFcmServiceAccount(env) {
  if (!env || !env.FCM_SERVICE_ACCOUNT) return null;
  try {
    const obj = JSON.parse(String(env.FCM_SERVICE_ACCOUNT));
    if (
      obj &&
      typeof obj.project_id === "string" &&
      typeof obj.client_email === "string" &&
      typeof obj.private_key === "string" &&
      obj.project_id.trim() &&
      obj.client_email.trim() &&
      obj.private_key.includes("PRIVATE KEY")
    ) {
      return {
        project_id: obj.project_id.trim(),
        client_email: obj.client_email.trim(),
        private_key: obj.private_key.trim(),
      };
    }
  } catch {}
  return null;
}

let fcmAccessCache = null;

function pemKeDerBytes(pem) {
  const clean = String(pem || "")
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/\s+/g, "");
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function ambilFcmAccessToken(env, forceRefresh = false) {
  const sa = parseFcmServiceAccount(env);
  if (!sa) {
    throw new Error("Secret FCM_SERVICE_ACCOUNT belum dikonfigurasi di Worker.");
  }
  const nowMs = Date.now();
  if (
    !forceRefresh &&
    fcmAccessCache &&
    fcmAccessCache.projectId === sa.project_id &&
    fcmAccessCache.expMs > nowMs + 60_000
  ) {
    return fcmAccessCache;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const header = bytesKeB64u(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claim = bytesKeB64u(new TextEncoder().encode(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600,
  })));
  const input = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemKeDerBytes(sa.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(input)),
  );
  const assertion = `${input}.${bytesKeB64u(sig)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${encodeURIComponent(assertion)}`,
  });
  if (!res.ok) {
    throw new Error(`FCM OAuth2 gagal (${res.status})`);
  }
  const j = await res.json();
  if (!j || !j.access_token) {
    throw new Error("FCM OAuth2 tidak mengembalikan access_token.");
  }
  const ttlSec = Math.max(300, Number(j.expires_in || 3600) - 300);
  fcmAccessCache = {
    token: String(j.access_token),
    projectId: sa.project_id,
    expMs: Date.now() + ttlSec * 1000,
  };
  return fcmAccessCache;
}

async function kirimSatuFcm(fcmToken, payloadObj, env, retried = false) {
  const auth = await ambilFcmAccessToken(env, retried);
  const judul = String(payloadObj.judul || "OSIS TARPAN ONE").slice(0, 80);
  const isi = String(payloadObj.isi || "Ada info baru.").slice(0, 180);
  const url = String(payloadObj.url || "/informasi").slice(0, 300);
  const tag = String(payloadObj.tag || "tarpan").slice(0, 64);

  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(auth.projectId)}/messages:send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token: fcmToken,
          notification: {
            title: judul,
            body: isi,
          },
          android: {
            priority: "HIGH",
            ttl: "86400s",
            notification: {
              channel_id: "osis_high_priority",
              sound: "default",
              default_vibrate_timings: true,
              notification_priority: "PRIORITY_MAX",
              visibility: "PUBLIC",
              color: "#E11D2E",
              tag,
            },
          },
          data: {
            judul,
            isi,
            url,
            tag,
          },
        },
      }),
    },
  );

  if (res.status === 401 && !retried) {
    fcmAccessCache = null;
    return kirimSatuFcm(fcmToken, payloadObj, env, true);
  }
  if (res.status === 404) return 410;
  if (res.status === 400) {
    try {
      const errTxt = await res.text();
      if (/UNREGISTERED|NOT_FOUND|registration token is not a valid/i.test(errTxt)) {
        return 410;
      }
    } catch {}
  }
  return res.status;
}

async function kirimSatuPush(sub, payloadObj, env, jwtCache) {
  const fcmToken = ekstrakFcmToken(sub && sub.endpoint);
  if (fcmToken) {
    return kirimSatuFcm(fcmToken, payloadObj, env);
  }
  const ep = new URL(sub.endpoint);
  if (!endpointPushValid(ep)) {
    throw new Error("Endpoint push tidak diizinkan.");
  }
  const asal = ep.origin;
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const body = await enkripsiPush(sub.p256dh, sub.auth, payloadBytes);
  let jwtPromise = jwtCache && jwtCache.get(asal);
  if (!jwtPromise) {
    jwtPromise = vapidJwt(asal, env);
    if (jwtCache) jwtCache.set(asal, jwtPromise);
  }
  const jwt = await jwtPromise;
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      TTL: "2419200",
      // high = bangunkan HP segera walau layar mati / mode hemat daya.
      // Tanpa ini push dianggap prioritas normal dan bisa ditunda HP
      // (Doze) sampai app dibuka — persis gejala "muncul pas buka app".
      Urgency: "high",
      Authorization: "vapid t=" + jwt + ", k=" + String(env.VAPID_PUBLIC).trim(),
    },
    body,
  });
  return res.status;
}

async function kirimBatchPush(subs, payload, env) {
  const base = String(env.SUPABASE_URL).replace(/\/$/, "");
  const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY };
  const jwtCache = new Map(); // Cache VAPID JWT per origin dalam 1 batch (hemat CPU)
  let terkirim = 0, gagal = 0;
  const basiIds = [];
  const basiEp = [];
  const rincian = {};
  function catatRincian(kunci) {
    kunci = String(kunci);
    rincian[kunci] = (rincian[kunci] || 0) + 1;
  }
  const BATCH = 25;
  for (let i = 0; i < subs.length; i += BATCH) {
    const pot = subs.slice(i, i + BATCH);
    const hasil = await Promise.allSettled(pot.map((s) => kirimSatuPush(s, payload, env, jwtCache)));
    hasil.forEach((hsl, k) => {
      if (hsl.status === "fulfilled" && hsl.value >= 200 && hsl.value < 300) terkirim++;
      else {
        gagal++;
        let kunci = "ERR_UNKNOWN";
        if (hsl.status === "fulfilled") {
          kunci = String(hsl.value);
          if (hsl.value === 404 || hsl.value === 410) {
            const subItem = pot[k];
            const sid = subItem && Number(subItem.id);
            if (Number.isFinite(sid) && sid > 0) basiIds.push(sid);
            else if (subItem && subItem.endpoint) basiEp.push(subItem.endpoint);
          }
        } else {
          const m = String((hsl.reason && hsl.reason.message) || hsl.reason || "unknown").slice(0, 80);
          kunci = "ERR:" + m;
        }
        catatRincian(kunci);
      }
    });
  }
  // Bulk delete subscription basi dalam 1 subrequest saja
  const dibersihkan = basiIds.length + basiEp.length;
  if (basiIds.length) {
    try {
      await fetch(`${base}/rest/v1/push_subscriptions?id=in.(${basiIds.join(",")})`, {
        method: "DELETE", headers: h,
      });
    } catch {}
  } else if (basiEp.length) {
    try {
      await Promise.allSettled(basiEp.slice(0, 5).map((ep) =>
        fetch(`${base}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(ep)}`, {
          method: "DELETE", headers: h,
        }),
      ));
    } catch {}
  }
  return { total: subs.length, terkirim, gagal, dibersihkan, rincian };
}

async function tanganiPushKirim(req, env) {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) {
    return jsonResponse({ error: "Worker belum dikonfigurasi (VAPID hilang). Jalankan wrangler secret put VAPID_PUBLIC / VAPID_PRIVATE." }, 500, env, req);
  }
  if (!env.SUPABASE_SERVICE_KEY) {
    return jsonResponse({ error: "Worker belum dikonfigurasi (service key hilang)." }, 500, env, req);
  }
  const { state, authUserId } = await jwtValid(env, req);
  if (state === "tanpa-token") return jsonResponse({ error: "Belum login — login dulu." }, 401, env, req);
  if (state !== "ok") return jsonResponse({ error: "Sesi tidak valid — login ulang dulu." }, 401, env, req);
  const osisId = await cekHakOsis(env, authUserId);
  if (!osisId) return jsonResponse({ error: "Akun ini tidak punya hak kirim notif." }, 403, env, req);

  let body;
  try { body = await req.json(); }
  catch { return jsonResponse({ error: "Body harus JSON." }, 400, env, req); }

  const base = String(env.SUPABASE_URL).replace(/\/$/, "");
  const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY };

  let kalRow = null;
  let isSuperBroadcast = false;
  if (body && body.only_super) {
    const superUser = await cekSuper(env, authUserId);
    if (!superUser) return jsonResponse({ error: "Halaman ini khusus super admin." }, 403, env, req);
    isSuperBroadcast = true;
  } else if (body && body.modul === "kalender") {
    const kalId = Number(body.kalender_id || 0);
    if (!kalId) return jsonResponse({ error: "ID jadwal kalender tidak valid." }, 400, env, req);
    try {
      const rk = await fetch(`${base}/rest/v1/osis_kalender?id=eq.${kalId}&select=id,angkatan_id,sekbid_id`, { headers: h });
      const arrK = rk.ok ? await rk.json() : [];
      kalRow = Array.isArray(arrK) && arrK[0] ? arrK[0] : null;
    } catch {}
    if (!kalRow) return jsonResponse({ error: "Jadwal kalender tidak ditemukan." }, 404, env, req);
    const bolehKal = await cekBisaKalender(env, osisId, kalRow.sekbid_id);
    if (!bolehKal) return jsonResponse({ error: "Kamu tidak punya hak kirim pengingat untuk jadwal ini." }, 403, env, req);
  } else {
    const bolehInfo = await cekBisaHalaman(env, osisId, "informasi");
    if (!bolehInfo) return jsonResponse({ error: "Kamu tidak punya hak kirim notifikasi informasi." }, 403, env, req);
  }

  const judul = String(body.judul || "").trim().slice(0, 80);
  const isi = String(body.isi || "").trim().slice(0, 180);
  let urlTarget = String(body.url || "/informasi").trim().slice(0, 300) || "/informasi";
  if (/^https?:\/\//i.test(urlTarget)) {
    try {
      const u = new URL(urlTarget);
      const hostLow = u.hostname.toLowerCase();
      if (hostLow !== "osistarpanone.my.id" && hostLow !== "app.osistarpanone.my.id") {
        urlTarget = "/informasi";
      }
    } catch {
      urlTarget = "/informasi";
    }
  } else if (
    urlTarget.startsWith("//") ||
    !/^(\/[a-z0-9_-]|#\/|osis\/|polling|changelog)/i.test(urlTarget)
  ) {
    urlTarget = "#/informasi";
  }

  // Target granular khusus Super Admin: custom user_ids, sekbid_ids, dan/atau angkatan_id
  const parseIdList = (raw, maxLen) => {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    for (const v of raw) {
      const n = Number(v);
      if (Number.isInteger(n) && n > 0) {
        seen.add(n);
        if (seen.size >= maxLen) break;
      }
    }
    return [...seen];
  };
  const targetUserIds = isSuperBroadcast ? parseIdList(body.target_user_ids, 500) : [];
  const targetSekbidIds = isSuperBroadcast ? parseIdList(body.target_sekbid_ids, 50) : [];
  const rawAngId = isSuperBroadcast ? Number(body.target_angkatan_id || 0) : 0;
  const targetAngkatanId =
    Number.isInteger(rawAngId) && rawAngId > 0 ? rawAngId : null;
  const hasCustomFilter = targetUserIds.length > 0 || targetSekbidIds.length > 0;

  let aud = (kalRow || hasCustomFilter)
    ? "osis"
    : String(body.audience || "publik").trim().toLowerCase();
  if (!["publik", "osis", "semua"].includes(aud)) aud = "publik";
  if (!judul || !isi) return jsonResponse({ error: "Judul + isi wajib diisi." }, 400, env, req);

  const rawAfterId = Number(body.after_id || 0);
  const afterId = Number.isFinite(rawAfterId) && rawAfterId > 0 ? Math.floor(rawAfterId) : 0;
  const rawBatch = Number(body.batch_size || PUSH_BATCH_DEFAULT);
  const batchSize = Number.isFinite(rawBatch) && rawBatch > 0
    ? Math.min(Math.floor(rawBatch), PUSH_BATCH_MAX)
    : PUSH_BATCH_DEFAULT;
  const tagPush = String(body.tag || "").trim().slice(0, 64) || ("tarpan-" + Date.now());

  let filterAud = "";
  if (aud === "publik") filterAud = "&audience=in.(publik,semua)";
  else if (aud === "osis") filterAud = "&audience=in.(osis,semua)";
  const filterCursor = afterId > 0 ? `&id=gt.${afterId}` : "";
  let rawSubs = [];
  try {
    const r = await fetch(
      `${base}/rest/v1/push_subscriptions?select=id,endpoint,p256dh,auth,user_key${filterAud}${filterCursor}&order=id.asc&limit=${PUSH_FETCH_LIMIT}`,
      { headers: h },
    );
    if (!r.ok) throw new Error("DB " + r.status);
    rawSubs = await r.json();
    if (!Array.isArray(rawSubs)) rawSubs = [];
  } catch {
    return jsonResponse({ error: "Gagal ambil daftar subscriber." }, 500, env, req);
  }

  let cocok = rawSubs;
  if (kalRow && cocok.length) {
    const allowed = await ambilTargetKeysKalender(env, kalRow.angkatan_id, kalRow.sekbid_id);
    if (allowed) {
      cocok = cocok.filter((s) => {
        const uk = String((s && s.user_key) || "").trim();
        if (!uk && !kalRow.sekbid_id) return true;
        return allowed.has(uk);
      });
    }
  } else if (isSuperBroadcast && cocok.length && (hasCustomFilter || (aud === "osis" && targetAngkatanId))) {
    let allowedKeys = null;
    if (targetUserIds.length > 0) {
      allowedKeys = new Set(targetUserIds.map((id) => `osis:${id}`));
    } else {
      const params = ["select=id", "limit=1000"];
      if (targetSekbidIds.length > 0) {
        params.push(`sekbid_id=in.(${targetSekbidIds.join(",")})`);
      }
      if (targetAngkatanId) {
        params.push(`angkatan_id=eq.${targetAngkatanId}`);
      }
      try {
        const ru = await fetch(`${base}/rest/v1/osis_users?${params.join("&")}`, { headers: h });
        if (!ru.ok) throw new Error("DB " + ru.status);
        const uArr = await ru.json();
        allowedKeys = new Set(
          Array.isArray(uArr) ? uArr.map((u) => `osis:${Number(u.id)}`) : [],
        );
      } catch {
        return jsonResponse({ error: "Gagal memfilter target pengurus." }, 500, env, req);
      }
    }
    cocok = cocok.filter((s) => {
      const uk = String((s && s.user_key) || "").trim().toLowerCase();
      return Boolean(uk && allowedKeys && allowedKeys.has(uk));
    });
  }

  const potongan = cocok.slice(0, batchSize);
  const adaLagiDiCocok = cocok.length > batchSize;
  const mungkinAdaHalamanBerikut = rawSubs.length >= PUSH_FETCH_LIMIT;
  const selesai = !adaLagiDiCocok && !mungkinAdaHalamanBerikut;
  let nextAfterId = afterId;
  if (adaLagiDiCocok && potongan.length) {
    nextAfterId = Number(potongan[potongan.length - 1].id) || afterId;
  } else if (mungkinAdaHalamanBerikut && rawSubs.length) {
    nextAfterId = Number(rawSubs[rawSubs.length - 1].id) || afterId;
  } else if (potongan.length) {
    nextAfterId = Number(potongan[potongan.length - 1].id) || afterId;
  }
  const sisa = Math.max(0, cocok.length - potongan.length);

  if (!potongan.length) {
    return jsonResponse({
      ok: true,
      total: 0,
      terkirim: 0,
      gagal: 0,
      dibersihkan: 0,
      rincian: {},
      selesai,
      next_after_id: nextAfterId,
      sisa,
      tag: tagPush,
      ...(selesai && afterId === 0 ? { info: "Belum ada HP target yang aktifkan notif." } : {}),
    }, 200, env, req);
  }

  const payload = { judul, isi, url: urlTarget, tag: tagPush };
  const stat = await kirimBatchPush(potongan, payload, env);
  return jsonResponse({
    ok: true,
    ...stat,
    selesai,
    next_after_id: nextAfterId,
    sisa,
    tag: tagPush,
  }, 200, env, req);
}

// =========================================================================
// CRON PENGINGAT KALENDER OTOMATIS (Zona Asia/Jakarta UTC+7)
// Jalan tiap 30 menit: cek jadwal aktif H-1 malam (19:00 WIB),
// Hari-H pagi (06:30 WIB), & 1 jam sebelum jam_mulai.
// =========================================================================
function formatWibSekarang() {
  const wib = new Date(Date.now() + 7 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  const todayYmd = `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(wib.getUTCDate())}`;
  const bsk = new Date(wib.getTime() + 86400 * 1000);
  const besokYmd = `${bsk.getUTCFullYear()}-${pad(bsk.getUTCMonth() + 1)}-${pad(bsk.getUTCDate())}`;
  const menit = wib.getUTCHours() * 60 + wib.getUTCMinutes();
  return { todayYmd, besokYmd, menit };
}

function parseJamKeMenit(jamStr) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(jamStr || "").trim());
  if (!m) return null;
  const hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

async function jalankanCronKalender(env) {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE || !env.SUPABASE_SERVICE_KEY || !env.SUPABASE_URL) {
    return;
  }
  const base = String(env.SUPABASE_URL).replace(/\/$/, "");
  const h = {
    apikey: env.SUPABASE_SERVICE_KEY,
    Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY,
    "Content-Type": "application/json",
  };
  const { todayYmd, besokYmd, menit } = formatWibSekarang();

  let kandidat = [];
  let angkatanAktifSet = null;
  try {
    const [rKal, rAng] = await Promise.all([
      fetch(
        `${base}/rest/v1/osis_kalender?selesai=eq.false&pengingat=neq.mati&tanggal=in.(${todayYmd},${besokYmd})&select=id,angkatan_id,sekbid_id,judul,tanggal,jam_mulai,jam_selesai,lokasi,pengingat,notif_h1_at,notif_h0_at&limit=100`,
        { headers: h }
      ),
      fetch(`${base}/rest/v1/angkatan?aktif=eq.true&select=id`, { headers: h }),
    ]);
    if (!rKal.ok) return;
    kandidat = await rKal.json();
    if (rAng.ok) {
      const arrAng = await rAng.json();
      if (Array.isArray(arrAng) && arrAng.length) {
        angkatanAktifSet = new Set(arrAng.map((a) => Number(a.id)));
      }
    }
  } catch {
    return;
  }

  if (!Array.isArray(kandidat) || !kandidat.length) return;

  // Ambil daftar subscriber OSIS sekali untuk siklus cron ini
  let allOsisSubs = [];
  try {
    const rSub = await fetch(
      `${base}/rest/v1/push_subscriptions?select=id,endpoint,p256dh,auth,user_key&audience=in.(osis,semua)&order=id.asc&limit=1000`,
      { headers: h }
    );
    if (!rSub.ok) return;
    allOsisSubs = await rSub.json();
  } catch {
    return;
  }
  if (!Array.isArray(allOsisSubs) || !allOsisSubs.length) return;

  // Jaga budget subrequest Workers Free (50/invokasi; 3 sudah terpakai di atas)
  let sisaSub = 44;
  let sudahKirimDiSiklus = 0;

  for (const row of kandidat) {
    if (sisaSub < 4) break;
    if (angkatanAktifSet && row.angkatan_id && !angkatanAktifSet.has(Number(row.angkatan_id))) {
      continue;
    }
    const tgl = String(row.tanggal || "").slice(0, 10);
    const mode = String(row.pengingat || "mati");
    let jenisKirim = ""; // "h1" | "h0"

    if (tgl === besokYmd && !row.notif_h1_at && (mode === "h_min_1" || mode === "keduanya")) {
      if (menit >= 19 * 60) jenisKirim = "h1";
    } else if (tgl === todayYmd && !row.notif_h0_at && (mode === "hari_h" || mode === "keduanya" || mode === "1_jam")) {
      if (mode === "1_jam") {
        const mAcara = parseJamKeMenit(row.jam_mulai);
        if (mAcara != null) {
          if (menit >= mAcara - 60 && menit <= mAcara + 120) jenisKirim = "h0";
        } else if (menit >= 6 * 60 + 30) {
          jenisKirim = "h0";
        }
      } else if (menit >= 6 * 60 + 30) {
        jenisKirim = "h0";
      }
    }

    if (!jenisKirim) continue;

    const allowed = await ambilTargetKeysKalender(env, row.angkatan_id, row.sekbid_id);
    sisaSub -= 1;
    const targetSubs = allowed
      ? allOsisSubs.filter((s) => {
          const uk = String((s && s.user_key) || "").trim();
          if (!uk && !row.sekbid_id) return true;
          return allowed.has(uk);
        })
      : (row.sekbid_id ? [] : allOsisSubs);

    const maksPushJadwal = Math.max(0, sisaSub - 2); // sisakan 1 PATCH + 1 bulk DELETE
    if (sudahKirimDiSiklus > 0 && targetSubs.length > maksPushJadwal) {
      // Budget tinggal sedikit — tunda jadwal berikutnya ke siklus cron selanjutnya
      break;
    }

    // Tandai terkirim lebih dulu untuk mencegah duplikasi
    const patchBody = jenisKirim === "h1"
      ? { notif_h1_at: new Date().toISOString() }
      : { notif_h0_at: new Date().toISOString() };
    try {
      const rp = await fetch(`${base}/rest/v1/osis_kalender?id=eq.${row.id}`, {
        method: "PATCH",
        headers: h,
        body: JSON.stringify(patchBody),
      });
      sisaSub -= 1;
      if (!rp.ok) continue;
    } catch {
      continue;
    }

    if (!targetSubs.length) continue;

    const targetKirim = targetSubs.length > maksPushJadwal
      ? targetSubs.slice(0, maksPushJadwal)
      : targetSubs;
    if (targetKirim.length < targetSubs.length) {
      console.warn(JSON.stringify({
        event: "cron_kalender_push_truncated",
        kalender_id: row.id,
        dikirim: targetKirim.length,
        total_target: targetSubs.length,
      }));
    }
    if (!targetKirim.length) break;

    const jamInfo = row.jam_mulai
      ? `Pukul ${row.jam_mulai}${row.jam_selesai ? "–" + row.jam_selesai : ""} WIB`
      : "Seharian";
    const judul = (jenisKirim === "h1" ? `🔔 Besok: ${row.judul}` : `⏰ Hari Ini: ${row.judul}`).slice(0, 80);
    const isi = `${jenisKirim === "h1" ? "Besok · " : ""}${jamInfo}${row.lokasi ? " · 📍 " + row.lokasi : ""}`.slice(0, 180);

    const stat = await kirimBatchPush(
      targetKirim,
      { judul, isi, url: `osis/kalender?id=${row.id}`, tag: `tarpan-kal-${row.id}-${jenisKirim}` },
      env
    );
    sisaSub -= targetKirim.length + (stat.dibersihkan > 0 ? 1 : 0);
    sudahKirimDiSiklus++;
  }
}

// Diagnostik (GET /push-status, wajib login OSIS): cek secret VAPID kepasang
// atau tidak + jumlah subscriber per audience. TIDAK mengembalikan secret.
async function tanganiPushStatus(req, env) {
  const { state, authUserId } = await jwtValid(env, req);
  if (state === "tanpa-token") return jsonResponse({ error: "Belum login — login dulu." }, 401, env, req);
  if (state !== "ok") return jsonResponse({ error: "Sesi tidak valid — login ulang dulu." }, 401, env, req);
  const osisId = await cekHakOsis(env, authUserId);
  if (!osisId) return jsonResponse({ error: "Akun ini tidak punya hak." }, 403, env, req);
  let pubOk = false, privOk = false;
  try {
    const pub = b64uKeBytes(env.VAPID_PUBLIC);
    pubOk = pub.length === 65 && pub[0] === 4;
  } catch { pubOk = false; }
  try {
    const priv = b64uKeBytes(env.VAPID_PRIVATE);
    privOk = priv.length === 32;
  } catch { privOk = false; }
  const fcmOk = Boolean(parseFcmServiceAccount(env));
  const isSuper = await cekSuper(env, authUserId);
  const hitung = { total: 0, publik: 0, osis: 0, semua: 0, fcm_native: 0 };
  const userDevices = {};
  try {
    const base = String(env.SUPABASE_URL).replace(/\/$/, "");
    const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY };
    const r = await fetch(`${base}/rest/v1/push_subscriptions?select=audience,user_key,endpoint&limit=1000`, { headers: h });
    if (r.ok) {
      const arr = await r.json();
      (arr || []).forEach((s) => {
        hitung.total++;
        const a = String(s.audience || "");
        if (hitung[a] !== undefined) hitung[a]++;
        if (ekstrakFcmToken(s.endpoint)) hitung.fcm_native++;
        if (isSuper && (a === "osis" || a === "semua")) {
          const uk = String(s.user_key || "").trim().toLowerCase();
          const m = /^osis:(\d+)$/.exec(uk);
          if (m) {
            userDevices[m[1]] = (userDevices[m[1]] || 0) + 1;
          }
        }
      });
    }
  } catch {}
  // Cocok tidak PUBLIC di Worker dengan yang dipakai frontend subscribe?
  // Frontend kirimkan kuncinya sebagai query (?k=...) buat dibandingin.
  let kunciCocok = null;
  try {
    const k = new URL(req.url).searchParams.get("k") || "";
    if (k) kunciCocok = String(k).trim() === String(env.VAPID_PUBLIC || "").trim();
  } catch {}
  return jsonResponse({
    ok: true,
    vapid_public_ok: pubOk,
    vapid_private_ok: privOk,
    fcm_ok: fcmOk,
    vapid_subject: String(env.VAPID_SUBJECT || "mailto:admin@osistarpanone.my.id"),
    kunci_cocok_frontend: kunciCocok,
    subscriber: hitung,
    ...(isSuper ? { user_devices: userDevices } : {}),
  }, 200, env, req);
}

export default {
  async scheduled(_event, env, ctx) {
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(jalankanCronKalender(env));
    } else {
      await jalankanCronKalender(env);
    }
  },

  async fetch(req, env) {
    const url = new URL(req.url);

    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env, req) });
    }

    if (url.pathname === "/push-kirim" && req.method === "POST") {
      return tanganiPushKirim(req, env);
    }

    if (url.pathname === "/push-status" && req.method === "GET") {
      return tanganiPushStatus(req, env);
    }

    if (url.pathname !== "/presign" || req.method !== "POST") {
      return jsonResponse({ error: "Not found. Gunakan POST /presign, POST /push-kirim, atau GET /push-status." }, 404, env, req);
    }

    if (!env.R2_ENDPOINT || !env.R2_BUCKET || !env.R2_ACCESS_KEY || !env.R2_SECRET_KEY) {
      return jsonResponse({ error: "Worker belum dikonfigurasi (R2 env hilang)." }, 500, env, req);
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Body harus JSON." }, 400, env, req);
    }

    const op = body.op === "delete" ? "delete" : body.op === "copy" ? "copy" : "put";
    const path = String(body.path || "").replace(/^\/+/, "");
    const sourcePath = op === "copy" ? String(body.sourcePath || "").replace(/^\/+/, "") : "";

    if (!validasiPath(path)) {
      return jsonResponse({ error: "Path tidak diizinkan." }, 400, env, req);
    }
    if (op === "copy") {
      if (!validasiPath(sourcePath)) {
        return jsonResponse({ error: "Path sumber tidak diizinkan." }, 400, env, req);
      }
      if (sourcePath === path) {
        return jsonResponse({ error: "Path tujuan harus berbeda dari sumber." }, 400, env, req);
      }
    }

    // Aturan auth:
    // - PUT ke path publik formulir/* berpola: bebas (responden tanpa login).
    // - Selain itu: wajib JWT valid + terlink ke osis_users + punya hak kelola.
    //   (signUp terbuka untuk klaim akun, tapi akun tak terlink = tak berhak.)
    const publik = op === "put" && POLA_PUBLIK.test(path);
    if (!publik) {
      if (!env.SUPABASE_SERVICE_KEY) {
        return jsonResponse({ error: "Worker belum dikonfigurasi (service key hilang)." }, 500, env, req);
      }
      const { state, authUserId } = await jwtValid(env, req);
      if (state === "tanpa-token") {
        return jsonResponse({ error: "Belum login — login dulu." }, 401, env, req);
      }
      if (state !== "ok") {
        return jsonResponse({ error: "Sesi tidak valid — login ulang dulu." }, 401, env, req);
      }
      const osisId = await cekHakOsis(env, authUserId);
      if (!osisId) {
        return jsonResponse({ error: "Akun ini tidak punya hak upload." }, 403, env, req);
      }
      const bolehPath = await cekHakPath(env, osisId, path, op === "copy" ? "put" : op);
      const bolehSrc = op === "copy" ? await cekHakPath(env, osisId, sourcePath, "copy") : true;
      if (!bolehPath || !bolehSrc) {
        return jsonResponse({ error: "Kamu tidak punya hak kelola media untuk modul ini." }, 403, env, req);
      }
    }

    const region = env.R2_REGION || "auto";

    try {
      if (op === "put") {
        const contentType = String(body.contentType || "");
        if (!CONTENT_BOLEH.has(contentType)) {
          return jsonResponse({ error: "Tipe file tidak diizinkan." }, 400, env, req);
        }
        const signed = await presignUrl({
          method: "PUT",
          endpoint: env.R2_ENDPOINT,
          bucket: env.R2_BUCKET,
          key: path,
          accessKey: env.R2_ACCESS_KEY,
          secretKey: env.R2_SECRET_KEY,
          region,
          expiresIn: UMUR_PRESIGN_DETIK,
        });
        const publicUrl = `${String(env.PUBLIC_BASE_URL).replace(/\/$/, "")}/${encodeKey(path)}`;
        return jsonResponse({ url: signed, method: "PUT", publicUrl, path, expiresIn: UMUR_PRESIGN_DETIK }, 200, env, req);
      }

      if (op === "copy") {
        const res = await copyObjectR2(env, sourcePath, path);
        if (res.status === 404) {
          return jsonResponse({ error: "File sumber tidak ditemukan di R2." }, 404, env, req);
        }
        if (!res.ok) {
          return jsonResponse({ error: `Salin R2 gagal (${res.status}).` }, 502, env, req);
        }
        const publicUrl = `${String(env.PUBLIC_BASE_URL).replace(/\/$/, "")}/${encodeKey(path)}`;
        return jsonResponse({ ok: true, sourcePath, path, publicUrl }, 200, env, req);
      }

      if (op === "delete") {
        const res = await hapusObjectR2(env, path);
        if (!res.ok && res.status !== 404) {
          return jsonResponse({ error: `Hapus R2 gagal (${res.status}).` }, 502, env, req);
        }
        return jsonResponse({ ok: true, path }, 200, env, req);
      }

      return jsonResponse({ error: "Metode tidak didukung." }, 400, env, req);
    } catch (e) {
      return jsonResponse({ error: "Gagal memproses permintaan R2." }, 500, env, req);
    }
  },
};
