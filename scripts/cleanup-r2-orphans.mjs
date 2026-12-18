// scripts/cleanup-r2-orphans.mjs — hapus objek R2 yang tidak lagi dipakai DB.
//
// Aman: default DRY-RUN (cuma laporan). Hapus beneran hanya kalau APPLY=1.
// Objek yang lebih baru dari MIN_AGE_MINUTES tidak dihapus (antisipasi upload
// yang belum sempat tercatat di DB). Thumbnail dari media yang masih dipakai
// otomatis ikut dipertahankan.
//
// PAKAI:
//   # preview (tidak menghapus apa pun):
//   node scripts/cleanup-r2-orphans.mjs
//   # eksekusi:
//   $env:APPLY="1"; node scripts/cleanup-r2-orphans.mjs
//   # opsional: hanya folder tertentu
//   $env:FOLDERS="dokumen,poster"; node scripts/cleanup-r2-orphans.mjs
//
// ENV WAJIB (sama dengan script migrasi/backfill R2):
//   SUPABASE_URL, SUPABASE_SERVICE_KEY (service_role, JANGAN commit!),
//   R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY, R2_SECRET_KEY
// ENV OPSIONAL:
//   R2_REGION (default "auto"), APPLY=1 (eksekusi hapus), DRY_RUN=0 (alias),
//   FOLDERS=a,b (batasi hapus per folder), MIN_AGE_MINUTES (default 60),
//   SAMPLE (jumlah contoh kunci ditampilkan, default 20)

import { createClient } from "@supabase/supabase-js";
import {
  S3Client,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const R2_ENDPOINT = process.env.R2_ENDPOINT;
const R2_BUCKET = process.env.R2_BUCKET || "osis-media";
const R2_ACCESS_KEY = process.env.R2_ACCESS_KEY;
const R2_SECRET_KEY = process.env.R2_SECRET_KEY;
const R2_REGION = process.env.R2_REGION || "auto";
const APPLY = process.env.APPLY === "1";
const MIN_AGE_MINUTES = Number(process.env.MIN_AGE_MINUTES ?? 60);
const SAMPLE = Math.max(0, Number(process.env.SAMPLE ?? 20));
const ONLY_FOLDERS = (process.env.FOLDERS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

for (const [nama, val] of Object.entries({
  SUPABASE_URL,
  SUPABASE_SERVICE_KEY,
  R2_ENDPOINT,
  R2_ACCESS_KEY,
  R2_SECRET_KEY,
})) {
  if (!val) {
    console.error(`ENV hilang: ${nama}`);
    process.exit(1);
  }
}

const supa = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const s3 = new S3Client({
  region: R2_REGION,
  endpoint: R2_ENDPOINT,
  credentials: { accessKeyId: R2_ACCESS_KEY, secretAccessKey: R2_SECRET_KEY },
  forcePathStyle: false,
});

const FOLDER_BOLEH = new Set([
  "gallery", "web", "angkatan", "prestasi", "kegiatan", "agenda",
  "profil", "anggota", "pengurus", "sekbid", "pimpinan", "notulensi",
  "proker", "program", "dokumen", "kas", "evaluasi", "formulir", "polling",
  "poster", "moments", "feed", "arsip", "informasi", "pelantikan",
]);

const MEDIA_HOSTS = (() => {
  const list = ["media.osistarpanone.my.id"];
  return new Set(list.map((h) => h.toLowerCase()));
})();

const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i;
const IMAGE_EXT = /\.(jpg|jpeg|png|webp|gif)$/i;

const keep = new Set();

function pathThumb(key) {
  const i = key.lastIndexOf(".");
  if (VIDEO_EXT.test(key)) {
    return (i < 0 ? key : key.slice(0, i)) + "-thumb.jpg";
  }
  if (i < 0) return key + "-thumb";
  return key.slice(0, i) + "-thumb" + key.slice(i);
}

function addKeep(key) {
  if (!key) return;
  keep.add(key);
  // Thumbnail yang dihasilkan uploadMediaR2 + varian jpg umum.
  const t = pathThumb(key);
  if (t) keep.add(t);
  const dot = key.lastIndexOf(".");
  const base = dot > 0 ? key.slice(0, dot) : key;
  if (IMAGE_EXT.test(key) || VIDEO_EXT.test(key)) {
    keep.add(`${base}-thumb.jpg`);
  }
}

function normalizeKey(raw, { strict = false } = {}) {
  let s = String(raw ?? "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      const host = u.hostname.toLowerCase();
      const path = decodeURIComponent(u.pathname).replace(/^\/+/, "");
      if (MEDIA_HOSTS.has(host) || host.endsWith(".r2.dev")) {
        return path;
      }
      if (host.includes("r2.cloudflarestorage.com")) {
        const parts = path.split("/");
        return parts[0] === R2_BUCKET ? parts.slice(1).join("/") : path;
      }
      const storageMark = "/storage/v1/object/public/";
      const idx = u.pathname.indexOf(storageMark);
      if (idx >= 0) {
        const rest = u.pathname.slice(idx + storageMark.length).replace(/^\/+/, "");
        const parts = rest.split("/");
        return parts.length > 1 ? parts.slice(1).join("/") : "";
      }
      return ""; // tautan eksternal, bukan objek R2
    } catch {
      return "";
    }
  }
  s = s.split("?")[0].split("#")[0].replace(/^\/+/, "").trim();
  if (!s || /\s/.test(s)) return "";
  if (strict) {
    const folder = s.split("/")[0];
    if (!FOLDER_BOLEH.has(folder)) return "";
  }
  return s;
}

function walkValue(val) {
  if (val == null) return;
  if (typeof val === "string") {
    // Coba parse JSON string (kalau jsonb dikirim sebagai teks).
    const trimmed = val.trim();
    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        walkValue(JSON.parse(trimmed));
        return;
      } catch {
        // bukan JSON valid, lanjut sebagai string biasa
      }
    }
    const key = normalizeKey(val);
    if (key) addKeep(key);
    return;
  }
  if (Array.isArray(val)) {
    for (const el of val) walkValue(el);
    return;
  }
  if (typeof val === "object") {
    for (const v of Object.values(val)) walkValue(v);
  }
}

async function ambilSemua(tabel, kolom, orderCol = "id") {
  const rows = [];
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    let q = supa.from(tabel).select(kolom).range(from, from + PAGE - 1);
    if (orderCol) q = q.order(orderCol, { ascending: true });
    const { data, error } = await q;
    if (error) throw new Error(`baca ${tabel}: ${error.message}`);
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  return rows;
}

const TABEL_JSON = [
  { tabel: "arsip", kolom: "fotos", order: "id" },
  { tabel: "gallery", kolom: "fotos", order: "id" },
  { tabel: "kegiatan", kolom: "fotos", order: "id" },
  { tabel: "pelantikan", kolom: "fotos", order: "id" },
  { tabel: "prestasi", kolom: "fotos", order: "id" },
  { tabel: "sekbid_agenda", kolom: "fotos", order: "id" },
  { tabel: "rapat_notulensi", kolom: "lampiran", order: "id" },
];

const TABEL_KOLOM = [
  { tabel: "feed_posts", kolom: "media_key,thumb_key", order: "id" },
  { tabel: "moments", kolom: "media_key,thumb_key", order: "id" },
  { tabel: "informasi_publik", kolom: "link_lampiran", order: "id" },
  { tabel: "osis_dokumen", kolom: "file_path", order: "id" },
  { tabel: "wawancara_dokumentasi", kolom: "file_path", order: "id" },
  { tabel: "osis_kas", kolom: "bukti_path", order: "id" },
  { tabel: "osis_users", kolom: "foto", order: "id" },
  { tabel: "pengurus", kolom: "foto", order: "id" },
  {
    tabel: "pimpinan",
    kolom: "foto_angkatan,ketua_foto,wakil_foto",
    order: "id",
  },
  { tabel: "polling_kandidat", kolom: "foto", order: "id" },
  { tabel: "poster", kolom: "foto", order: "id" },
  { tabel: "sekbid", kolom: "foto", order: "id" },
  { tabel: "web_foto", kolom: "path", order: "kunci" },
  // Jaga-jaga media yang tersimpan di JSONB konfigurasi/kuis.
  { tabel: "osis_tes_soal", kolom: "opsi,kunci,pembahasan", order: "id" },
  { tabel: "osis_tes", kolom: "pengaturan", order: "id" },
  { tabel: "site_content", kolom: "nilai", order: "kunci" },
  { tabel: "pengaturan", kolom: "nilai", order: "id" },
];

async function kumpulReferensi() {
  for (const def of TABEL_JSON) {
    const rows = await ambilSemua(def.tabel, def.kolom, def.order);
    for (const row of rows) walkValue(row[def.kolom]);
  }
  for (const def of TABEL_KOLOM) {
    const rows = await ambilSemua(def.tabel, def.kolom, def.order);
    for (const row of rows) {
      for (const kolom of def.kolom.split(",")) walkValue(row[kolom.trim()]);
    }
  }
}

async function listR2() {
  const items = [];
  let token;
  do {
    const res = await s3.send(
      new ListObjectsV2Command({
        Bucket: R2_BUCKET,
        ContinuationToken: token,
        MaxKeys: 1000,
      }),
    );
    for (const o of res.Contents || []) {
      if (!o.Key) continue;
      items.push({
        key: o.Key,
        size: Number(o.Size || 0),
        lastModified: o.LastModified ? new Date(o.LastModified) : null,
      });
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return items;
}

function fmtBytes(n) {
  const x = Number(n || 0);
  if (x < 1024) return `${x} B`;
  if (x < 1024 * 1024) return `${(x / 1024).toFixed(1)} KB`;
  if (x < 1024 * 1024 * 1024) return `${(x / (1024 * 1024)).toFixed(1)} MB`;
  return `${(x / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function main() {
  console.log("Mengumpulkan referensi media dari database...");
  await kumpulReferensi();
  console.log(`  ${keep.size} kunci (termasuk thumbnail) dipertahankan.`);

  console.log("Mengambil daftar objek R2...");
  const objects = await listR2();
  const totalBytes = objects.reduce((s, o) => s + o.size, 0);
  console.log(`  ${objects.length} objek (${fmtBytes(totalBytes)}).`);

  const cutoff =
    MIN_AGE_MINUTES > 0 ? Date.now() - MIN_AGE_MINUTES * 60 * 1000 : 0;

  const orphanAll = [];
  const protectedOld = [];
  let unknownFolder = [];
  for (const o of objects) {
    if (keep.has(o.key)) continue;
    const folder = o.key.split("/")[0];
    if (!FOLDER_BOLEH.has(folder)) {
      unknownFolder.push(o);
      continue;
    }
    if (ONLY_FOLDERS.length && !ONLY_FOLDERS.includes(folder)) continue;
    if (cutoff && o.lastModified && o.lastModified.getTime() > cutoff) {
      protectedOld.push(o);
      continue;
    }
    orphanAll.push(o);
  }

  const orphanBytes = orphanAll.reduce((s, o) => s + o.size, 0);
  const byFolder = new Map();
  for (const o of orphanAll) {
    const folder = o.key.split("/")[0];
    const cur = byFolder.get(folder) || { count: 0, bytes: 0 };
    cur.count++;
    cur.bytes += o.size;
    byFolder.set(folder, cur);
  }

  console.log("\n=== RINGKASAN ===");
  console.log(`Objek di R2        : ${objects.length} (${fmtBytes(totalBytes)})`);
  console.log(`Kunci dipakai DB   : ${keep.size}`);
  console.log(
    `Kandidat yatim     : ${orphanAll.length} (${fmtBytes(orphanBytes)})`,
  );
  if (protectedOld.length) {
    console.log(
      `Dilewati (<${MIN_AGE_MINUTES} menit): ${protectedOld.length} objek`,
    );
  }
  if (unknownFolder.length) {
    console.log(
      `Folder tak dikenal (tidak dihapus): ${unknownFolder.length} objek`,
    );
  }
  if (ONLY_FOLDERS.length) {
    console.log(`Filter FOLDERS     : ${ONLY_FOLDERS.join(", ")}`);
  }
  if (byFolder.size) {
    console.log("\nYatim per folder:");
    for (const [folder, info] of [...byFolder.entries()].sort(
      (a, b) => b[1].count - a[1].count,
    )) {
      console.log(
        `  ${folder.padEnd(14)} ${String(info.count).padStart(6)} objek  ${fmtBytes(info.bytes)}`,
      );
    }
  }
  if (SAMPLE > 0 && orphanAll.length) {
    console.log(`\nContoh ${Math.min(SAMPLE, orphanAll.length)} objek yatim:`);
    for (const o of orphanAll.slice(0, SAMPLE)) {
      console.log(`  - ${o.key} (${fmtBytes(o.size)})`);
    }
  }

  if (!orphanAll.length) {
    console.log("\nTidak ada objek yatim untuk dihapus.");
    return;
  }

  if (!APPLY) {
    console.log(
      "\nDRY-RUN: belum ada yang dihapus. Jalankan ulang dengan APPLY=1 untuk menghapus.",
    );
    return;
  }

  console.log(`\nMenghapus ${orphanAll.length} objek yatim...`);
  let terhapus = 0;
  const gagal = [];
  let no = 0;
  for (const batch of chunk(orphanAll, 500)) {
    no++;
    try {
      const res = await s3.send(
        new DeleteObjectsCommand({
          Bucket: R2_BUCKET,
          Delete: {
            Objects: batch.map((o) => ({ Key: o.key })),
            Quiet: true,
          },
        }),
      );
      const errs = res.Errors || [];
      terhapus += batch.length - errs.length;
      for (const e of errs) {
        gagal.push({ key: e.Key, message: `${e.Code || "Error"}: ${e.Message || ""}` });
      }
    } catch (err) {
      for (const o of batch) {
        gagal.push({ key: o.key, message: String(err?.message || err) });
      }
    }
    console.log(
      `  batch ${no}: ${terhapus}/${orphanAll.length} objek terhapus, ${gagal.length} gagal`,
    );
  }

  console.log("\n=== SELESAI ===");
  console.log(`Terhapus: ${terhapus} objek`);
  console.log(`Gagal   : ${gagal.length} objek`);
  if (gagal.length) {
    console.log("Contoh gagal:");
    for (const g of gagal.slice(0, 10)) {
      console.log(`  - ${g.key}: ${g.message}`);
    }
  }
}

main().catch((err) => {
  console.error("Gagal:", err?.message || err);
  process.exit(1);
});
