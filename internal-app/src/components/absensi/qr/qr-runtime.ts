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

export interface SesiQrState {
  sesiId: number;
  slot: number;
  dataUrl: string;
  error: string;
}

export interface KartuQrState {
  slot: number;
  dataUrl: string;
  nama: string;
  kelas: string;
  tahun: number | null;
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
