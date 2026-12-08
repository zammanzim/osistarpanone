import * as React from "react";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Loader2,
  Users,
  UserX,
  X,
  Zap,
} from "lucide-react";
import { fmtTanggalPanjang, labelAbsensiStatus } from "@/api/absensi";
import { cn } from "@/lib/utils";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  statusBadgeVariant,
  type LangsungData,
} from "./absensi-manager-helpers";

export interface AbsensiLangsungSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isKegiatan: boolean;
  langsungBusy: boolean;
  selesaiProgress: string;
  langsungTanggal: string;
  setLangsungTanggal: React.Dispatch<React.SetStateAction<string>>;
  langsungKegiatan: string;
  setLangsungKegiatan: React.Dispatch<React.SetStateAction<string>>;
  langsungSearch: string;
  setLangsungSearch: React.Dispatch<React.SetStateAction<string>>;
  langsungActiveIdx: number;
  setLangsungActiveIdx: React.Dispatch<React.SetStateAction<number>>;
  langsungData: LangsungData;
  rosterFokusCount: number;
  onTandaiHadir: (nama: string) => void;
  onBatalHadir: (nama: string) => void;
  onRequestSelesai: () => void;
}

export function AbsensiLangsungSheet({
  open,
  onOpenChange,
  isKegiatan,
  langsungBusy,
  selesaiProgress,
  langsungTanggal,
  setLangsungTanggal,
  langsungKegiatan,
  setLangsungKegiatan,
  langsungSearch,
  setLangsungSearch,
  langsungActiveIdx,
  setLangsungActiveIdx,
  langsungData,
  rosterFokusCount,
  onTandaiHadir,
  onBatalHadir,
  onRequestSelesai,
}: AbsensiLangsungSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      title="Absen Langsung"
      subtitle="Ketik nama lalu tekan Enter atau klik untuk menandai hadir secara kilat."
      icon={Zap}
      iconTone="yellow"
      badge="Kilat"
      badgeTone="edit"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={langsungBusy}
            onClick={() => onOpenChange(false)}
          >
            Tutup
          </Button>
          <Button
            type="button"
            disabled={langsungBusy}
            onClick={onRequestSelesai}
          >
            {langsungBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            <Check className="h-4 w-4" />
            <span>
              {selesaiProgress
                ? `Menyimpan ${selesaiProgress}...`
                : `Selesai (${langsungData.belumSemua.length} sisa → Alpha)`}
            </span>
          </Button>
        </>
      }
    >
      <div className="osis-fcols">
        {/* Left: Progress + Controls + Belum Hadir */}
        <div className="osis-fstack">
          <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)] p-4 text-[var(--inv-fg)] shadow-[3px_3px_0_var(--sh)]">
            <div className="truncate text-xs font-extrabold uppercase tracking-wider text-[var(--yellow)]">
              {langsungKegiatan.trim() || "(tanpa kegiatan)"}
            </div>
            <div className="text-xs font-semibold opacity-80">
              {fmtTanggalPanjang(langsungTanggal)}
            </div>
            <div className="mt-2 text-xl font-black">
              {langsungData.hadirCount} / {langsungData.total} HADIR
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border border-white/25 bg-white/15">
              <div
                className="h-full bg-[var(--yellow)] transition-[width] duration-300"
                style={{
                  width: `${langsungData.total > 0 ? Math.round((langsungData.hadirCount / langsungData.total) * 100) : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <CalendarDays className="h-4 w-4 text-[var(--red)]" />
                <span>Sesi Absensi</span>
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lgs-tgl">Tanggal</Label>
                <OsisDatePicker
                  id="lgs-tgl"
                  type="date"
                  value={langsungTanggal}
                  onChange={setLangsungTanggal}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lgs-keg">Nama Kegiatan</Label>
                <Input
                  id="lgs-keg"
                  value={langsungKegiatan}
                  onChange={(e) => setLangsungKegiatan(e.target.value)}
                  placeholder={
                    isKegiatan
                      ? "cth: LDKS / Classmeeting"
                      : "cth: Kumpulan rutin"
                  }
                  maxLength={120}
                />
              </div>
            </div>
          </div>

          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <Users className="h-4 w-4 text-[var(--red)]" />
                <span>Belum Hadir</span>
              </span>
              <Badge variant="outline">{langsungData.belum.length}</Badge>
              <p className="osis-fsec-desc">
                Ketik nama lalu pakai ↑↓ + Enter atau ketuk untuk tandai hadir.
              </p>
            </div>

            <Input
              id="lgs-search"
              data-no-enter-submit="1"
              value={langsungSearch}
              onChange={(e) => {
                setLangsungSearch(e.target.value);
                setLangsungActiveIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setLangsungActiveIdx((i) =>
                    langsungData.belum.length > 0
                      ? (i + 1) % langsungData.belum.length
                      : 0,
                  );
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setLangsungActiveIdx((i) =>
                    langsungData.belum.length > 0
                      ? (i - 1 + langsungData.belum.length) %
                        langsungData.belum.length
                      : 0,
                  );
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (langsungData.belum.length === 0) return;
                  const pick =
                    langsungData.belum.length === 1
                      ? langsungData.belum[0]
                      : langsungData.belum[langsungActiveIdx] ||
                        langsungData.belum[0];
                  if (pick) onTandaiHadir(pick.nama);
                }
              }}
              placeholder="Ketik nama lalu Enter..."
            />

            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {langsungData.belum.length === 0 ? (
                <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                  {rosterFokusCount > 0
                    ? "Semua anggota tersaring / sudah tercatat."
                    : "Memuat anggota..."}
                </div>
              ) : (
                langsungData.belum.map((p, i) => {
                  const active = i === langsungActiveIdx;
                  return (
                    <button
                      key={`${p.nama}-${p.tahun ?? "x"}`}
                      type="button"
                      disabled={langsungBusy}
                      onClick={() => onTandaiHadir(p.nama)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-[10px] border-2 px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer disabled:opacity-50",
                        active
                          ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                          : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                      )}
                    >
                      <span className="truncate">{p.nama}</span>
                      <span className="ml-2 shrink-0 text-[10px] font-black uppercase">
                        Hadir
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Sudah Hadir + Izin/Sakit/Alpha */}
        <div className="osis-fstack">
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl text-[var(--green)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--green)]" />
                <span>Sudah Hadir</span>
              </span>
              <Badge variant="green">{langsungData.sudah.length} orang</Badge>
            </div>
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {langsungData.sudah.length === 0 ? (
                <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                  Belum ada yang hadir.
                </div>
              ) : (
                langsungData.sudah.map((p) => (
                  <div
                    key={`done-${p.nama}-${p.tahun ?? "x"}`}
                    className="flex items-center justify-between gap-2 rounded-[10px] border-2 border-[var(--green)]/40 bg-[var(--green-bg)] px-3 py-1.5 text-xs font-bold"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate text-[var(--green)]">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{p.nama}</span>
                    </span>
                    <button
                      type="button"
                      disabled={langsungBusy}
                      onClick={() => onBatalHadir(p.nama)}
                      title="Batalkan (salah pencet)"
                      className="rounded p-1 text-[var(--gray)] hover:bg-[var(--red)] hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <UserX className="h-4 w-4 text-[var(--red)]" />
                <span>Izin / Sakit / Alpha</span>
              </span>
              <Badge variant="secondary">
                {langsungData.blokir.length} orang
              </Badge>
            </div>
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {langsungData.blokir.length === 0 ? (
                <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                  Tidak ada.
                </div>
              ) : (
                langsungData.blokir.map((p) => (
                  <div
                    key={`blk-lgs-${p.nama}-${p.tahun ?? "x"}`}
                    className="flex items-center justify-between rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold"
                  >
                    <span className="truncate">{p.nama}</span>
                    <Badge variant={statusBadgeVariant(p.status)}>
                      {labelAbsensiStatus(p.status)}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </OsisSheet>
  );
}
