// Lazy-load encoder/decoder QR hanya saat benar-benar dipakai
let jsQrPromise: Promise<typeof import("jsqr")> | null = null;
export function loadJsQr() {
  if (!jsQrPromise) jsQrPromise = import("jsqr");
  return jsQrPromise;
}

let qrCodePromise: Promise<typeof import("qrcode")> | null = null;
export async function generateQrDataUrl(
  text: string,
  options: {
    width: number;
    margin: number;
    color: { dark: string; light: string };
    errorCorrectionLevel: "L" | "M" | "Q" | "H";
  },
): Promise<string> {
  if (!qrCodePromise) qrCodePromise = import("qrcode");
  const mod = await qrCodePromise;
  const toDataURL =
    mod.toDataURL ??
    (mod as unknown as { default?: typeof mod }).default?.toDataURL;
  return toDataURL(text, options);
}

export interface ScanFeedback {
  kind: "ok" | "info" | "err";
  title: string;
  desc: string;
}

export interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

export interface WindowWithBarcodeDetector extends Window {
  BarcodeDetector?: new (options?: {
    formats?: string[];
  }) => BarcodeDetectorLike;
  webkitAudioContext?: typeof AudioContext;
}

export interface KartuQrState {
  token: string;
  ver: number;
  dataUrl: string;
  nama: string;
  kelas: string;
  tahun: number | null;
  jabatan: string;
  angkatanNama: string;
  error: string;
}

export function playBeep(ok: boolean): void {
  try {
    const win = window as WindowWithBarcodeDetector;
    const Ctx = window.AudioContext || win.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? "sine" : "sawtooth";
    osc.frequency.setValueAtTime(ok ? 880 : 240, ctx.currentTime);
    if (ok) {
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.09);
    }
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 260);
  } catch {
    // Abaikan jika WebAudio diblokir
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memuat gambar QR."));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function triggerPngDownload(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Render kartu QR siap cetak/share (poster sesi atau Kartu ID) ke PNG lalu download.
 */
export async function downloadStyledQrPng(opts: {
  qrText: string;
  headerBadge: string;
  title: string;
  subtitle: string;
  footerText: string;
  pin?: string | null;
  filename: string;
}): Promise<void> {
  const qrDataUrl = await generateQrDataUrl(opts.qrText, {
    width: 600,
    margin: 2,
    color: { dark: "#141013", light: "#ffffff" },
    errorCorrectionLevel: "M",
  });
  const qrImg = await loadImage(qrDataUrl);

  const W = 900;
  const hasPin = Boolean(opts.pin && opts.pin.trim());
  const H = hasPin ? 1240 : 1120;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung browser ini.");

  // Background paper
  ctx.fillStyle = "#fff9ec";
  ctx.fillRect(0, 0, W, H);

  // Hard shadow card
  const pad = 44;
  const cw = W - pad * 2;
  const ch = H - pad * 2;
  drawRoundedRect(ctx, pad + 12, pad + 12, cw, ch, 34);
  ctx.fillStyle = "#161214";
  ctx.fill();

  // Main card
  drawRoundedRect(ctx, pad, pad, cw, ch, 34);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#161214";
  ctx.stroke();

  // Header band
  ctx.save();
  drawRoundedRect(ctx, pad, pad, cw, 180, 34);
  ctx.clip();
  ctx.fillStyle = "#161214";
  ctx.fillRect(pad, pad, cw, 180);
  // Top accent bar
  ctx.fillStyle = "#e11d2e";
  ctx.fillRect(pad, pad, cw / 2, 14);
  ctx.fillStyle = "#ffd11a";
  ctx.fillRect(pad + cw / 2, pad, cw / 2, 14);
  ctx.restore();

  // Header divider
  ctx.beginPath();
  ctx.moveTo(pad, pad + 180);
  ctx.lineTo(pad + cw, pad + 180);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#161214";
  ctx.stroke();

  // Header texts
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd11a";
  ctx.font = "900 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.headerBadge.toUpperCase(), W / 2, pad + 72);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px system-ui, -apple-system, sans-serif";
  const titleText =
    opts.title.length > 34 ? `${opts.title.slice(0, 33)}…` : opts.title;
  ctx.fillText(titleText, W / 2, pad + 124);

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.subtitle.slice(0, 56), W / 2, pad + 160);

  // QR Box
  const qrSize = 540;
  const qrBoxPad = 28;
  const bx = (W - (qrSize + qrBoxPad * 2)) / 2;
  const by = pad + 225;
  drawRoundedRect(
    ctx,
    bx + 8,
    by + 8,
    qrSize + qrBoxPad * 2,
    qrSize + qrBoxPad * 2,
    28,
  );
  ctx.fillStyle = "#161214";
  ctx.fill();
  drawRoundedRect(
    ctx,
    bx,
    by,
    qrSize + qrBoxPad * 2,
    qrSize + qrBoxPad * 2,
    28,
  );
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#161214";
  ctx.stroke();

  ctx.drawImage(qrImg, bx + qrBoxPad, by + qrBoxPad, qrSize, qrSize);

  let nextY = by + qrSize + qrBoxPad * 2 + 52;

  if (hasPin && opts.pin) {
    const pw = 460;
    const ph = 92;
    const px = (W - pw) / 2;
    const py = nextY - 24;
    drawRoundedRect(ctx, px, py, pw, ph, 20);
    ctx.fillStyle = "#161214";
    ctx.fill();
    ctx.fillStyle = "#ffd11a";
    ctx.font = "900 42px ui-monospace, monospace";
    ctx.fillText(
      `PIN: ${opts.pin.trim().split("").join(" ")}`,
      W / 2,
      py + 60,
    );
    nextY = py + ph + 54;
  }

  // Footer
  ctx.fillStyle = "#161214";
  ctx.font = "800 24px ui-monospace, monospace";
  ctx.fillText(opts.footerText, W / 2, nextY);

  ctx.fillStyle = "#6f6668";
  ctx.font = "700 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("OSIS TARPAN ONE · SMKS Taruna Harapan 1 Cipatat", W / 2, nextY + 38);

  triggerPngDownload(canvas.toDataURL("image/png"), opts.filename);
}
