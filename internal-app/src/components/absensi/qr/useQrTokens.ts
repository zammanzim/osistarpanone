import * as React from "react";
import { toast } from "sonner";
import {
  pesanQr,
  qrAbsenKartuToken,
  qrAbsenSesiToken,
  type QrSesiItem,
} from "@/api/absensi";
import type { OsisUser } from "@/types/auth";
import type { QrTabId } from "../AbsensiQrShared";
import {
  generateQrDataUrl,
  type KartuQrState,
  type SesiQrState,
} from "./qr-runtime";

export interface UseQrTokensOptions {
  open: boolean;
  tab: QrTabId;
  opMode: "tampil" | "scan";
  sesiAktif: QrSesiItem | null;
  user: OsisUser | null;
  isSimulasiUser?: boolean;
  bigQr: boolean;
  belumMigrasi: boolean;
  clockOffsetRef: React.MutableRefObject<number>;
  onPublished: () => void;
  refetchSesi: () => Promise<unknown>;
}

export function useQrTokens({
  open,
  tab,
  opMode,
  sesiAktif,
  user,
  isSimulasiUser = false,
  bigQr,
  belumMigrasi,
  clockOffsetRef,
  onPublished,
  refetchSesi,
}: UseQrTokensOptions) {
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  const [sesiQrState, setSesiQrState] = React.useState<SesiQrState | null>(
    null,
  );
  const [kartuQrState, setKartuQrState] = React.useState<KartuQrState | null>(
    null,
  );
  const sesiTokenFetchRef = React.useRef<string>("");
  const kartuTokenFetchRef = React.useRef<number>(-1);

  // 1-second timer for countdown + 20s QR rotation
  React.useEffect(() => {
    if (!open) return;
    const tick = () => setNowMs(Date.now() + clockOffsetRef.current);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const currentSlot = Math.floor(nowMs / 20_000);
  const sisaDetik = Math.max(1, 20 - (Math.floor(nowMs / 1000) % 20));
  const rotPct = Math.round((sisaDetik / 20) * 100);

  // Fetch QR Sesi token setiap 20s slot saat operator di Mode 1 (Tampilkan QR)
  React.useEffect(() => {
    if (
      !open ||
      tab !== "kelola" ||
      opMode !== "tampil" ||
      !sesiAktif ||
      !user
    ) {
      return;
    }
    const fetchKey = `${sesiAktif.id}:${currentSlot}:${bigQr ? "big" : "sm"}`;
    if (sesiTokenFetchRef.current === fetchKey) return;
    sesiTokenFetchRef.current = fetchKey;

    let cancelled = false;
    (async () => {
      try {
        const r = await qrAbsenSesiToken({
          userId: user.id,
          sesiId: sesiAktif.id,
        });
        if (cancelled) return;
        if (r.server_now) {
          const ms = new Date(r.server_now).getTime();
          if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
        }
        if (r.status === "ERR_SESI_PUBLISHED") {
          toast.success("Sesi QR sudah masuk ke list absen.");
          onPublished();
          void refetchSesi();
          return;
        }
        if (r.status !== "OK" || !r.token) {
          setSesiQrState({
            sesiId: sesiAktif.id,
            slot: currentSlot,
            dataUrl: "",
            error: pesanQr(r.status),
          });
          return;
        }
        const url = await generateQrDataUrl(r.token, {
          width: bigQr ? 420 : 280,
          margin: 2,
          color: { dark: "#141013", light: "#ffffff" },
          errorCorrectionLevel: "M",
        });
        if (!cancelled) {
          setSesiQrState({
            sesiId: sesiAktif.id,
            slot: Number(r.slot ?? currentSlot),
            dataUrl: url,
            error: "",
          });
        }
      } catch (err) {
        if (!cancelled) {
          setSesiQrState({
            sesiId: sesiAktif.id,
            slot: currentSlot,
            dataUrl: "",
            error:
              err instanceof Error ? err.message : "Gagal memuat token QR.",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    open,
    tab,
    opMode,
    sesiAktif,
    user,
    currentSlot,
    bigQr,
    onPublished,
    refetchSesi,
  ]);

  // Fetch Kartu QR token setiap 20s slot saat user di Tab 3 (Kartu Saya)
  React.useEffect(() => {
    if (!open || tab !== "kartu" || belumMigrasi) return;

    // Saat Mode Uji sebagai user lain, jangan tampilkan Kartu QR milik Super Admin
    if (isSimulasiUser) {
      setKartuQrState({
        slot: currentSlot,
        dataUrl: "",
        nama: user?.nama || user?.username || "Pengurus",
        kelas: "",
        tahun: null,
        error:
          "Kartu QR Pribadi hanya aktif saat login langsung ke akun ini (dinonaktifkan di Mode Uji).",
      });
      return;
    }

    if (kartuTokenFetchRef.current === currentSlot && kartuQrState?.dataUrl) {
      return;
    }
    kartuTokenFetchRef.current = currentSlot;

    let cancelled = false;
    (async () => {
      try {
        const r = await qrAbsenKartuToken();
        if (cancelled) return;
        if (r.server_now) {
          const ms = new Date(r.server_now).getTime();
          if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
        }
        if (r.status !== "OK" || !r.token) {
          setKartuQrState({
            slot: currentSlot,
            dataUrl: "",
            nama: user?.nama || user?.username || "Pengurus",
            kelas: "",
            tahun: null,
            error: pesanQr(r.status),
          });
          return;
        }
        const url = await generateQrDataUrl(r.token, {
          width: 260,
          margin: 2,
          color: { dark: "#141013", light: "#ffffff" },
          errorCorrectionLevel: "M",
        });
        if (!cancelled) {
          setKartuQrState({
            slot: currentSlot,
            dataUrl: url,
            nama: r.nama || user?.nama || "Pengurus",
            kelas: r.kelas || "",
            tahun: r.tahun ?? null,
            error: "",
          });
        }
      } catch (err) {
        if (!cancelled) {
          setKartuQrState({
            slot: currentSlot,
            dataUrl: "",
            nama: user?.nama || "Pengurus",
            kelas: "",
            tahun: null,
            error:
              err instanceof Error ? err.message : "Gagal memuat Kartu QR.",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    open,
    tab,
    belumMigrasi,
    isSimulasiUser,
    currentSlot,
    user,
    kartuQrState?.dataUrl,
  ]);

  const resetSesiQr = React.useCallback(() => {
    sesiTokenFetchRef.current = "";
    setSesiQrState(null);
  }, []);

  return {
    nowMs,
    sisaDetik,
    rotPct,
    sesiQrState,
    kartuQrState,
    resetSesiQr,
  };
}
