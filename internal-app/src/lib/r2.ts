import { APP_CONFIG } from "./config";
import { supabase } from "./supabase";

export function isVideoPath(path: string | null | undefined): boolean {
  return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(String(path || ""));
}

export function getFoto(pathFoto: string | null | undefined): string {
  if (!pathFoto) return "";
  if (pathFoto.startsWith("http")) return pathFoto;
  const bersih = String(pathFoto).replace(/^\/+/, "");
  if (
    APP_CONFIG.R2_ENABLED &&
    APP_CONFIG.R2_PUBLIC_BASE.startsWith("http")
  ) {
    return `${APP_CONFIG.R2_PUBLIC_BASE.replace(/\/$/, "")}/${bersih}`;
  }
  return `${APP_CONFIG.SUPABASE_URL}/storage/v1/object/public/${APP_CONFIG.STORAGE_BUCKET}/${bersih}`;
}

export function pathThumb(path: string | null | undefined): string {
  const key = String(path || "").replace(/^\/+/, "");
  if (!key) return "";
  const i = key.lastIndexOf(".");
  if (isVideoPath(key)) {
    return (i < 0 ? key : key.slice(0, i)) + "-thumb.jpg";
  }
  if (i < 0) return key + "-thumb";
  return key.slice(0, i) + "-thumb" + key.slice(i);
}

export function getThumb(pathFoto: string | null | undefined): string {
  if (!pathFoto) return "";
  if (String(pathFoto).startsWith("http")) return getFoto(pathFoto);
  return getFoto(pathThumb(pathFoto));
}

interface PresignResponse {
  url: string;
  key?: string;
}

export async function r2MintaPresign(
  op: "put" | "delete",
  path: string,
  contentType?: string,
): Promise<PresignResponse> {
  const key = String(path).replace(/^\/+/, "");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || "";
  if (!token) {
    throw new Error("Sesi habis — login ulang dulu biar bisa upload.");
  }

  const res = await fetch(APP_CONFIG.R2_PRESIGN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(
      op === "delete" ? { op, path: key } : { op, path: key, contentType },
    ),
  });

  let body: { url?: string; key?: string; error?: string } | null = null;
  try {
    body = (await res.json()) as { url?: string; key?: string; error?: string };
  } catch {
    body = null;
  }

  if (!res.ok) {
    const pesan = body?.error || `Presign gagal (${res.status})`;
    throw new Error(
      res.status === 401 ? "Sesi habis — login ulang dulu." : pesan,
    );
  }
  if (!body?.url) {
    throw new Error("Presign tidak mengembalikan URL.");
  }
  return { url: body.url, key: body.key };
}

export async function compressImage(
  file: File,
  maxMB = 0.95,
  maxDim = 1920,
): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  if (file.size <= maxMB * 1024 * 1024) {
    try {
      const bmp = await createImageBitmap(file);
      const ok = bmp.width <= maxDim && bmp.height <= maxDim;
      bmp.close();
      if (ok) return file;
    } catch {
      // Lanjut proses canvas bila createImageBitmap gagal
    }
  }

  let img: HTMLImageElement;
  try {
    img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        URL.revokeObjectURL(url);
        resolve(im);
      };
      im.onerror = (e) => {
        URL.revokeObjectURL(url);
        reject(e);
      };
      im.src = url;
    });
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
  if (!ctx) return file;

  if (file.type === "image/png") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);

  const toBlob = (q: number, type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, q));

  let targetType =
    file.type === "image/png" && file.size > 1024 * 1024
      ? "image/jpeg"
      : file.type;
  if (targetType !== "image/jpeg" && targetType !== "image/webp") {
    targetType = "image/jpeg";
  }

  let quality = 0.85;
  let blob = await toBlob(quality, targetType);
  while (blob && blob.size > maxMB * 1024 * 1024 && quality > 0.42) {
    quality -= 0.12;
    blob = await toBlob(quality, targetType);
  }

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

  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
    type: targetType,
    lastModified: Date.now(),
  });
}

async function buatThumbVideo(
  file: File,
  maxDim = 400,
  quality = 0.68,
): Promise<File | null> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  try {
    const siap = await new Promise<boolean>((resolve) => {
      let selesai = false;
      const tutup = (ok: boolean) => {
        if (!selesai) {
          selesai = true;
          resolve(ok);
        }
      };
      const timer = setTimeout(() => tutup(false), 6000);
      v.onloadeddata = () => {
        const target =
          v.duration && isFinite(v.duration) && v.duration > 0.2
            ? Math.min(0.5, v.duration * 0.1)
            : 0;
        if (target > 0) {
          v.onseeked = () => {
            clearTimeout(timer);
            tutup(true);
          };
          try {
            v.currentTime = target;
          } catch {
            clearTimeout(timer);
            tutup(true);
          }
        } else {
          clearTimeout(timer);
          tutup(true);
        }
      };
      v.onerror = () => {
        clearTimeout(timer);
        tutup(false);
      };
      v.src = url;
    });

    if (!siap || !v.videoWidth || !v.videoHeight) return null;
    const scale = Math.min(1, maxDim / Math.max(v.videoWidth, v.videoHeight));
    const w = Math.max(1, Math.round(v.videoWidth * scale));
    const h = Math.max(1, Math.round(v.videoHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!blob) return null;
    return new File(
      [blob],
      String(file.name || "video").replace(/\.[^.]+$/, "-thumb.jpg"),
      { type: "image/jpeg", lastModified: Date.now() },
    );
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
    v.removeAttribute("src");
    v.load();
  }
}

export async function buatThumb(
  file: File,
  maxDim = 400,
  quality = 0.68,
): Promise<File | null> {
  try {
    if (!file || !file.type) return null;
    if (file.type.startsWith("video/")) {
      return await buatThumbVideo(file, maxDim, quality);
    }
    if (!file.type.startsWith("image/")) return null;

    const url = URL.createObjectURL(file);
    let img: HTMLImageElement | null = null;
    try {
      img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = url;
      });
    } finally {
      URL.revokeObjectURL(url);
    }

    const w0 = img.naturalWidth || img.width;
    const h0 = img.naturalHeight || img.height;
    if (!w0 || !h0) return null;
    const scale = Math.min(1, maxDim / Math.max(w0, h0));
    if (scale >= 1) return null;

    const w = Math.max(1, Math.round(w0 * scale));
    const h = Math.max(1, Math.round(h0 * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    if (file.type === "image/png") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!blob) return null;
    return new File(
      [blob],
      String(file.name || "foto").replace(/\.[^.]+$/, "-thumb.jpg"),
      { type: "image/jpeg", lastModified: Date.now() },
    );
  } catch {
    return null;
  }
}

function putWithProgress(
  url: string,
  file: File,
  contentType: string,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", contentType);
    if (onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload R2 gagal (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Upload R2 gagal (koneksi/CORS)."));
    xhr.send(file);
  });
}

async function unggahThumbR2(fileFull: File, key: string): Promise<void> {
  try {
    const thumb = await buatThumb(fileFull);
    if (!thumb || !thumb.size) return;
    const keyThumb = pathThumb(key);
    if (!keyThumb || keyThumb === key) return;
    const pres = await r2MintaPresign("put", keyThumb, "image/jpeg");
    await fetch(pres.url, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
      body: thumb,
    });
  } catch {
    // Best-effort: grid otomatis fallback ke full bila thumb gagal.
  }
}

export async function uploadMediaR2(
  file: File,
  path: string,
  opts?: { onProgress?: (percent: number) => void; skipCompress?: boolean },
): Promise<string> {
  let toUpload = file;
  if (!opts?.skipCompress && file.type.startsWith("image/")) {
    try {
      toUpload = await compressImage(file);
    } catch {
      toUpload = file;
    }
  }

  const key = String(path).replace(/^\/+/, "");
  const contentType = toUpload.type || file.type || "application/octet-stream";
  const pres = await r2MintaPresign("put", key, contentType);

  if (opts?.onProgress) {
    await putWithProgress(pres.url, toUpload, contentType, opts.onProgress);
  } else {
    const up = await fetch(pres.url, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: toUpload,
    });
    if (!up.ok) throw new Error(`Upload R2 gagal (${up.status})`);
  }

  await unggahThumbR2(toUpload, key);
  return key;
}

async function r2HapusKey(key: string): Promise<void> {
  const clean = String(key).replace(/^\/+/, "");
  if (!clean) return;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || "";
  if (!token) {
    throw new Error("Sesi habis — login ulang dulu.");
  }

  const res = await fetch(APP_CONFIG.R2_PRESIGN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ op: "delete", path: clean }),
  });

  let body: { url?: string; error?: string } | null = null;
  try {
    body = (await res.json()) as { url?: string; error?: string };
  } catch {
    body = null;
  }

  if (!res.ok) {
    const pesan = body?.error || `Hapus R2 gagal (${res.status})`;
    throw new Error(
      res.status === 401 ? "Sesi habis — login ulang dulu." : pesan,
    );
  }
  // Kompatibel dengan Worker lama yang masih membalas presigned DELETE.
  if (body?.url) {
    const del = await fetch(body.url, { method: "DELETE" });
    if (!del.ok && del.status !== 404) {
      throw new Error(`Hapus R2 gagal (${del.status})`);
    }
  }
}

export async function hapusMediaR2(path: string | null | undefined): Promise<void> {
  if (!path) return;
  const key = String(path).replace(/^\/+/, "");
  await r2HapusKey(key);
  try {
    const keyThumb = pathThumb(key);
    if (keyThumb && keyThumb !== key) {
      await r2HapusKey(keyThumb);
    }
  } catch {
    // Best-effort hapus thumb pendamping.
  }
}

async function r2CopyKey(sourceKey: string, destKey: string): Promise<void> {
  const src = String(sourceKey).replace(/^\/+/, "");
  const dst = String(destKey).replace(/^\/+/, "");
  if (!src || !dst) throw new Error("Path salin R2 tidak valid.");
  if (src === dst) throw new Error("Path tujuan harus berbeda dari sumber.");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || "";
  if (!token) {
    throw new Error("Sesi habis — login ulang dulu.");
  }

  const res = await fetch(APP_CONFIG.R2_PRESIGN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ op: "copy", sourcePath: src, path: dst }),
  });

  let body: { ok?: boolean; error?: string } | null = null;
  try {
    body = (await res.json()) as { ok?: boolean; error?: string };
  } catch {
    body = null;
  }

  if (!res.ok) {
    const pesan = body?.error || `Salin R2 gagal (${res.status})`;
    throw new Error(
      res.status === 401 ? "Sesi habis — login ulang dulu." : pesan,
    );
  }
}

/**
 * Salin objek server-side di R2 (0 bandwidth browser).
 * Membutuhkan Worker osis-media-presign versi terbaru (op: "copy").
 */
export async function copyMediaR2(
  sourcePath: string,
  destPath: string,
): Promise<string> {
  const src = String(sourcePath).replace(/^\/+/, "");
  const dst = String(destPath).replace(/^\/+/, "");
  await r2CopyKey(src, dst);
  try {
    const srcThumb = pathThumb(src);
    const dstThumb = pathThumb(dst);
    if (srcThumb && dstThumb && srcThumb !== src && dstThumb !== dst) {
      await r2CopyKey(srcThumb, dstThumb);
    }
  } catch {
    // Best-effort salin thumb pendamping (abaikan bila tidak ada).
  }
  return dst;
}
