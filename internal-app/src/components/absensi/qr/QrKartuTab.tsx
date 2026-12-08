import { CheckCircle2, Loader2 } from "lucide-react";
import { fmtJam, type QrSesiItem } from "@/api/absensi";
import { initialsName } from "@/lib/utils";
import { sesiTitle } from "../AbsensiQrShared";
import type { KartuQrState } from "./qr-runtime";

export interface QrKartuTabProps {
  kartuQrState: KartuQrState | null;
  fallbackNama: string | undefined;
  sudahDraftSaya: QrSesiItem[];
  sisaDetik: number;
  rotPct: number;
}

export function QrKartuTab({
  kartuQrState,
  fallbackNama,
  sudahDraftSaya,
  sisaDetik,
  rotPct,
}: QrKartuTabProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-sm font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
          {initialsName(kartuQrState?.nama || fallbackNama)}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-black">
            {kartuQrState?.nama || fallbackNama || "Pengurus"}
          </div>
          <div className="text-xs font-semibold text-[var(--gray)]">
            {[
              kartuQrState?.kelas,
              kartuQrState?.tahun ? `Periode ${kartuQrState.tahun}` : "",
            ]
              .filter(Boolean)
              .join(" · ") || "Akun OSIS terverifikasi"}
          </div>
        </div>
      </div>

      {sudahDraftSaya.map((s) => (
        <div
          key={s.id}
          className="flex items-start gap-2 rounded-[12px] border-2 border-[var(--green)] bg-[var(--green-bg)] p-3 text-xs font-bold text-[var(--green)]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div>Sudah masuk draft: {sesiTitle(s)}</div>
            <div className="text-[11px] opacity-85">
              Otomatis masuk list absen jam {fmtJam(s.publish_at)}
            </div>
          </div>
        </div>
      ))}

      <div className="flex flex-col items-center gap-3 rounded-[18px] border-2 border-[var(--bd)] bg-[var(--surface)] p-4">
        <div className="flex h-60 w-60 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-white p-3 shadow-[3px_3px_0_var(--sh)]">
          {kartuQrState?.dataUrl ? (
            <img
              src={kartuQrState.dataUrl}
              alt="Kartu QR Pribadi"
              className="block h-52 w-52 rounded-lg"
            />
          ) : kartuQrState?.error ? (
            <div className="px-3 text-center text-xs font-bold text-[var(--red)]">
              {kartuQrState.error}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-xs font-bold text-[var(--gray)]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--red)]" />
              <span>Menyiapkan Kartu QR...</span>
            </div>
          )}
        </div>

        <div className="w-full max-w-xs space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
            <div
              className="h-full bg-[var(--red)] transition-[width] duration-700"
              style={{ width: `${rotPct}%` }}
            />
          </div>
          <p className="text-center text-xs font-semibold text-[var(--gray)]">
            QR berganti otomatis dalam{" "}
            <b className="text-[var(--ink)]">{sisaDetik} dtk</b> · Tunjukkan ke
            kamera operator
          </p>
        </div>
      </div>
    </div>
  );
}
