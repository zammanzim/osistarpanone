import * as React from "react";
import {
  pesanQr,
  qrAbsenKartuReset,
  qrAbsenKartuToken,
} from "@/api/absensi";
import type { OsisUser } from "@/types/auth";
import type { QrTabId } from "../AbsensiQrShared";
import { generateQrDataUrl, type KartuQrState } from "./qr-runtime";

const KARTU_CACHE_PREFIX = "osis_qr_kartu_v3_";

function readCachedKartu(userId: number): KartuQrState | null {
  try {
    const raw = localStorage.getItem(`${KARTU_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KartuQrState>;
    if (!parsed.token || !parsed.dataUrl) return null;
    return {
      token: String(parsed.token),
      ver: Number(parsed.ver || 1),
      dataUrl: String(parsed.dataUrl),
      nama: String(parsed.nama || ""),
      kelas: String(parsed.kelas || ""),
      tahun: parsed.tahun != null ? Number(parsed.tahun) : null,
      jabatan: String(parsed.jabatan || ""),
      angkatanNama: String(parsed.angkatanNama || ""),
      error: "",
    };
  } catch {
    return null;
  }
}

function writeCachedKartu(userId: number, state: KartuQrState): void {
  try {
    localStorage.setItem(`${KARTU_CACHE_PREFIX}${userId}`, JSON.stringify(state));
  } catch {
    // Abaikan error storage
  }
}

export interface UseQrTokensOptions {
  open: boolean;
  tab: QrTabId;
  hasActiveDrafts: boolean;
  user: OsisUser | null;
  isSimulasiUser?: boolean;
  belumMigrasi: boolean;
  clockOffsetRef: React.MutableRefObject<number>;
}

/**
 * Hook state QR v3 (TANPA refresh 20 detik):
 * - Ticker 1 detik hanya untuk countdown Auto-Publish saat ada draft aktif.
 * - Kartu ID diambil sekali + di-cache lokal agar instan & tahan sinyal lemot.
 */
export function useQrTokens({
  open,
  tab,
  hasActiveDrafts,
  user,
  isSimulasiUser = false,
  belumMigrasi,
  clockOffsetRef,
}: UseQrTokensOptions) {
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [kartuQrState, setKartuQrState] = React.useState<KartuQrState | null>(
    () => (user && !isSimulasiUser ? readCachedKartu(user.id) : null),
  );
  const [loadingKartu, setLoadingKartu] = React.useState(false);
  const [resettingKartu, setResettingKartu] = React.useState(false);
  const fetchedForUserRef = React.useRef<number | null>(null);

  // Ticker 1 detik khusus countdown Auto-Publish (hanya jalan kalau ada draft aktif)
  React.useEffect(() => {
    if (!open || !hasActiveDrafts) return;
    const tick = () => setNowMs(Date.now() + clockOffsetRef.current);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [open, hasActiveDrafts, clockOffsetRef]);

  const applyKartuResponse = React.useCallback(
    async (
      uid: number,
      r: Awaited<ReturnType<typeof qrAbsenKartuToken>>,
      fallbackNama: string,
      fallbackJabatan: string,
    ): Promise<KartuQrState> => {
      if (r.server_now) {
        const ms = new Date(r.server_now).getTime();
        if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
      }
      if (r.status !== "OK" || !r.token) {
        return {
          token: "",
          ver: 1,
          dataUrl: "",
          nama: fallbackNama,
          kelas: "",
          tahun: null,
          jabatan: fallbackJabatan,
          angkatanNama: "",
          error: pesanQr(r.status),
        };
      }
      const url = await generateQrDataUrl(r.token, {
        width: 300,
        margin: 2,
        color: { dark: "#141013", light: "#ffffff" },
        errorCorrectionLevel: "M",
      });
      const next: KartuQrState = {
        token: r.token,
        ver: Number(r.ver || 1),
        dataUrl: url,
        nama: r.nama || fallbackNama,
        kelas: r.kelas || "",
        tahun: r.tahun ?? null,
        jabatan: r.jabatan || fallbackJabatan,
        angkatanNama: r.angkatan_nama || "",
        error: "",
      };
      writeCachedKartu(uid, next);
      return next;
    },
    [clockOffsetRef],
  );

  // Fetch Kartu ID permanen sekali saat tab "kartu" dibuka (tanpa interval 20 dtk!)
  React.useEffect(() => {
    if (!open || tab !== "kartu" || belumMigrasi || !user) return;

    if (isSimulasiUser) {
      setKartuQrState({
        token: "",
        ver: 1,
        dataUrl: "",
        nama: user.nama || user.username || "Pengurus",
        kelas: "",
        tahun: null,
        jabatan: user.jabatan || "",
        angkatanNama: "",
        error:
          "Kartu ID Pribadi hanya aktif saat login langsung ke akun ini (dinonaktifkan di Mode Uji).",
      });
      return;
    }

    const cached = readCachedKartu(user.id);
    if (cached) {
      setKartuQrState((cur) => (cur?.token === cached.token ? cur : cached));
    }

    if (fetchedForUserRef.current === user.id) return;
    fetchedForUserRef.current = user.id;

    let cancelled = false;
    setLoadingKartu(!cached);
    void (async () => {
      try {
        const r = await qrAbsenKartuToken();
        if (cancelled) return;
        const next = await applyKartuResponse(
          user.id,
          r,
          user.nama || user.username || "Pengurus",
          user.jabatan || "",
        );
        if (!cancelled) setKartuQrState(next);
      } catch (err) {
        if (!cancelled && !cached) {
          setKartuQrState({
            token: "",
            ver: 1,
            dataUrl: "",
            nama: user.nama || user.username || "Pengurus",
            kelas: "",
            tahun: null,
            jabatan: user.jabatan || "",
            angkatanNama: "",
            error:
              err instanceof Error ? err.message : "Gagal memuat Kartu ID.",
          });
        }
      } finally {
        if (!cancelled) setLoadingKartu(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, tab, belumMigrasi, isSimulasiUser, user, applyKartuResponse]);

  const resetKartu = React.useCallback(async (): Promise<boolean> => {
    if (!user || isSimulasiUser || resettingKartu) return false;
    setResettingKartu(true);
    try {
      const r = await qrAbsenKartuReset();
      const next = await applyKartuResponse(
        user.id,
        r,
        user.nama || user.username || "Pengurus",
        user.jabatan || "",
      );
      setKartuQrState(next);
      return !next.error;
    } finally {
      setResettingKartu(false);
    }
  }, [user, isSimulasiUser, resettingKartu, applyKartuResponse]);

  return {
    nowMs,
    kartuQrState,
    loadingKartu,
    resettingKartu,
    resetKartu,
  };
}
