import * as React from "react";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Coins,
  FileText,
  Printer,
  UserCheck,
  Users,
} from "lucide-react";
import { fmtTanggalPendek } from "@/api/absensi";
import { getFoto } from "@/lib/r2";
import { cn, formatRupiah, initialsName } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RaporThresholds } from "@/api/rapor";
import { OsisRadarChart, OsisScoreGauge } from "@/components/osis/OsisCharts";
import { OsisPanel } from "@/components/osis/OsisKit";
import {
  RAPOR_WEIGHTS,
  raporStatusMeta,
  type RaporMemberSummary,
} from "./rapor-helpers";

export interface RaporPersonalCardProps {
  member: RaporMemberSummary | null;
  windowLabel: string;
  canViewAll: boolean;
  thresholds?: RaporThresholds;
  onBackToAll?: () => void;
  onPrintSingle?: (member: RaporMemberSummary) => void;
  userFallbackName?: string;
}

function absenStatusBadgeClass(status: string): string {
  switch (status) {
    case "hadir":
      return "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]";
    case "izin":
      return "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]";
    case "sakit":
      return "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]";
    case "alpha":
      return "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]";
    default:
      return "bg-[var(--paper-2)] text-[var(--gray)]";
  }
}

export function RaporPersonalCard({
  member,
  windowLabel,
  canViewAll,
  thresholds = { minAktif: 70, minCukup: 50 },
  onBackToAll,
  onPrintSingle,
  userFallbackName,
}: RaporPersonalCardProps) {
  const [riwayatTab, setRiwayatTab] = React.useState<"absen" | "kontribusi">(
    "absen",
  );

  if (!member) {
    return (
      <OsisPanel
        title="Rapor Pribadi Belum Tersedia"
        icon={AlertTriangle}
        iconTone="yellow"
      >
        <div className="space-y-4 py-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] shadow-[3px_3px_0_var(--sh)]">
            <Users className="h-7 w-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base font-black text-[var(--ink)]">
              Akun {userFallbackName || "kamu"} belum tertaut ke daftar Anggota
            </h3>
            <p className="text-xs sm:text-[13px] font-semibold leading-relaxed text-[var(--gray)]">
              Rapor keaktifan dihitung dari nama anggota pada periode angkatan
              aktif. Hubungi Sekretaris atau Super Admin untuk memastikan
              username akunmu sudah diisi di modul{" "}
              <span className="font-black text-[var(--ink)]">Anggota</span>.
            </p>
          </div>
          {canViewAll && onBackToAll && (
            <Button variant="yellow" size="sm" onClick={onBackToAll}>
              Lihat Semua Pengurus
            </Button>
          )}
        </div>
      </OsisPanel>
    );
  }

  const meta = raporStatusMeta(member.status);
  const fotoUrl = member.foto ? getFoto(member.foto) : "";

  return (
    <div className="space-y-4">
      {/* Header Identitas & Skor */}
      <div className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar className="h-14 w-14 sm:h-16 sm:w-16 rounded-[16px] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] shrink-0">
              {fotoUrl && (
                <AvatarImage src={fotoUrl} alt={member.nama} />
              )}
              <AvatarFallback className="rounded-[14px] text-lg">
                {initialsName(member.nama)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-lg sm:text-xl font-black tracking-tight text-[var(--ink)] truncate">
                  {member.nama}
                </h3>
                {member.isSaya && <Badge variant="yellow">Saya</Badge>}
              </div>
              <p className="mt-0.5 text-xs sm:text-[13px] font-bold text-[var(--gray)]">
                {member.jabatan} · Kelas {member.kelas}
                {member.tahun ? ` · ${member.tahun}` : ""}
              </p>
              <p className="mt-0.5 text-[11px] font-bold text-[var(--gray)]/80">
                Periode: {windowLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 shrink-0 border-t-2 border-dashed border-[var(--line)] pt-3 sm:border-t-0 sm:pt-0">
            <span
              className={cn(
                "inline-flex items-center rounded-full border-2 px-3 py-1 text-xs font-black uppercase tracking-[0.04em] shadow-[2px_2px_0_var(--sh)]",
                meta.badgeClass,
              )}
            >
              {meta.label}
            </span>
            <div className="tabular text-right">
              <span className="text-3xl font-black leading-none text-[var(--ink)]">
                {member.skor !== null ? member.skor : "—"}
              </span>
              <span className="ml-1 text-xs font-black text-[var(--gray)]">
                / 100
              </span>
            </div>
          </div>
        </div>

        {/* Visualisasi Arc Gauge + Radar 4-Pilar */}
        <div className="border-t-2 border-[var(--line)] bg-[var(--paper)] p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <OsisScoreGauge
              value={member.skor}
              minAktif={thresholds.minAktif}
              minCukup={thresholds.minCukup}
              label="Skor Adaptif"
            />
            <OsisRadarChart
              axes={[
                { label: "Rutin", value: member.rutin.skor },
                { label: "Kas", value: member.kasSkor },
                { label: "Kegiatan", value: member.kegiatan.skor },
                { label: "Kontr.", value: member.kontribusiSkor },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
            {canViewAll && onBackToAll ? (
              <Button variant="outline" size="sm" onClick={onBackToAll}>
                <Users className="h-3.5 w-3.5" />
                Semua Pengurus
              </Button>
            ) : (
              <span className="text-[11px] font-bold text-[var(--gray)]">
                Skor pribadi hanya terlihat oleh kamu &amp; BPH/Pembina.
              </span>
            )}
            {onPrintSingle && (
              <Button
                variant="yellow"
                size="sm"
                onClick={() => onPrintSingle(member)}
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Rapor Saya
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Grid 2x2 Pilar Penilaian */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Pilar 1: Kehadiran Rutin */}
        <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]">
                <CalendarCheck className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-black uppercase tracking-[0.04em] text-[var(--ink)] truncate">
                  Kehadiran Rutin
                </div>
                <div className="text-[10.5px] font-bold text-[var(--gray)]">
                  Bobot {RAPOR_WEIGHTS.rutin}%
                </div>
              </div>
            </div>
            <span className="tabular text-xl font-black text-[var(--ink)] shrink-0">
              {member.rutin.skor !== null ? `${member.rutin.skor}%` : "—"}
            </span>
          </div>
          {member.rutin.total > 0 ? (
            <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-0.5 text-[var(--tone-green-fg)]">
                Hadir {member.rutin.hadir}
              </span>
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-blue-bg)] px-2 py-0.5 text-[var(--tone-blue-fg)]">
                Izin {member.rutin.izin}
              </span>
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2 py-0.5 text-[var(--tone-amber-fg)]">
                Sakit {member.rutin.sakit}
              </span>
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-red-bg)] px-2 py-0.5 text-[var(--tone-red-fg)]">
                Alpha {member.rutin.alpha}
              </span>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[var(--gray)]">
              Belum ada data absensi rutin pada periode ini.
            </p>
          )}
        </div>

        {/* Pilar 2: Kegiatan & Panitia */}
        <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]">
                <UserCheck className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-black uppercase tracking-[0.04em] text-[var(--ink)] truncate">
                  Kegiatan &amp; Panitia
                </div>
                <div className="text-[10.5px] font-bold text-[var(--gray)]">
                  Bobot {RAPOR_WEIGHTS.kegiatan}%
                </div>
              </div>
            </div>
            <span className="tabular text-xl font-black text-[var(--ink)] shrink-0">
              {member.kegiatan.skor !== null ? `${member.kegiatan.skor}%` : "—"}
            </span>
          </div>
          {member.kegiatan.total > 0 ? (
            <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-0.5 text-[var(--tone-green-fg)]">
                Hadir {member.kegiatan.hadir}
              </span>
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-blue-bg)] px-2 py-0.5 text-[var(--tone-blue-fg)]">
                Izin {member.kegiatan.izin}
              </span>
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2 py-0.5 text-[var(--tone-amber-fg)]">
                Sakit {member.kegiatan.sakit}
              </span>
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-red-bg)] px-2 py-0.5 text-[var(--tone-red-fg)]">
                Alpha {member.kegiatan.alpha}
              </span>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[var(--gray)]">
              Belum ada data absensi kegiatan/panitia pada periode ini.
            </p>
          )}
        </div>

        {/* Pilar 3: Kepatuhan Uang Kas */}
        <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]">
                <Coins className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-black uppercase tracking-[0.04em] text-[var(--ink)] truncate">
                  Kepatuhan Uang Kas
                </div>
                <div className="text-[10.5px] font-bold text-[var(--gray)]">
                  Bobot {RAPOR_WEIGHTS.kas}%
                </div>
              </div>
            </div>
            <span className="tabular text-xl font-black text-[var(--ink)] shrink-0">
              {member.kasSkor !== null ? `${member.kasSkor}%` : "—"}
            </span>
          </div>
          {member.kasProg && member.kasProg.aktifKini > 0 ? (
            <div className="space-y-1 text-xs font-bold text-[var(--ink)]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--gray)]">Minggu lunas</span>
                <span className="tabular">
                  {member.kasProg.lunasKini} / {member.kasProg.aktifKini} minggu
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--gray)]">
                  {member.kasProg.tunggakanRp > 0
                    ? "Tunggakan"
                    : "Total setor"}
                </span>
                <span
                  className={cn(
                    "tabular",
                    member.kasProg.tunggakanRp > 0
                      ? "text-[var(--tone-red-fg)]"
                      : "text-[var(--tone-green-fg)]",
                  )}
                >
                  {member.kasProg.tunggakanRp > 0
                    ? formatRupiah(member.kasProg.tunggakanRp)
                    : formatRupiah(member.kasProg.totalSetor)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[var(--gray)]">
              Belum ada tagihan uang kas aktif.
            </p>
          )}
        </div>

        {/* Pilar 4: Kontribusi Dokumentasi */}
        <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]">
                <FileText className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-black uppercase tracking-[0.04em] text-[var(--ink)] truncate">
                  Kontribusi Dokumentasi
                </div>
                <div className="text-[10.5px] font-bold text-[var(--gray)]">
                  Bobot {RAPOR_WEIGHTS.kontribusi}%
                </div>
              </div>
            </div>
            <span className="tabular text-xl font-black text-[var(--ink)] shrink-0">
              {member.kontribusiSkor !== null
                ? `${member.kontribusiSkor}`
                : "—"}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
            <span className="rounded-md border border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink)]">
              {member.agendaCount} Agenda
            </span>
            <span className="rounded-md border border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink)]">
              {member.notulensiCount} Notulensi
            </span>
          </div>
        </div>
      </div>

      {/* Catatan & Rekomendasi */}
      {member.catatan.length > 0 && (
        <OsisPanel
          title="Catatan & Rekomendasi"
          icon={CheckCircle2}
          iconTone="green"
        >
          <div className="flex flex-wrap gap-2">
            {member.catatan.map((c, idx) => (
              <span
                key={idx}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] px-3 py-1 text-xs font-extrabold shadow-[1.5px_1.5px_0_var(--sh)]",
                  c.tone === "green"
                    ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                    : c.tone === "amber"
                      ? "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]"
                      : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                )}
              >
                {c.teks}
              </span>
            ))}
          </div>
        </OsisPanel>
      )}

      {/* Riwayat Terbaru */}
      <OsisPanel
        title="Riwayat Terbaru"
        icon={ClipboardList}
        iconTone="blue"
        action={
          <div className="flex items-center gap-1 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-0.5">
            <button
              type="button"
              onClick={() => setRiwayatTab("absen")}
              className={cn(
                "rounded-[7px] px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer",
                riwayatTab === "absen"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] border border-[var(--bd)]"
                  : "text-[var(--gray)] hover:text-[var(--ink)]",
              )}
            >
              Absensi ({member.riwayatAbsen.length})
            </button>
            <button
              type="button"
              onClick={() => setRiwayatTab("kontribusi")}
              className={cn(
                "rounded-[7px] px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer",
                riwayatTab === "kontribusi"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] border border-[var(--bd)]"
                  : "text-[var(--gray)] hover:text-[var(--ink)]",
              )}
            >
              Kontribusi ({member.riwayatKontribusi.length})
            </button>
          </div>
        }
      >
        {riwayatTab === "absen" ? (
          member.riwayatAbsen.length === 0 ? (
            <p className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
              Belum ada riwayat absensi pada periode ini.
            </p>
          ) : (
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {member.riwayatAbsen.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[var(--ink)]">
                      {item.label}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--gray)]">
                      {fmtTanggalPendek(item.tanggal)} ·{" "}
                      {item.jenis === "rutin"
                        ? "Rutin"
                        : item.jenis === "panitia"
                          ? "Panitia"
                          : "Kegiatan"}
                      {item.alasan ? ` · ${item.alasan}` : ""}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border border-[var(--bd)] px-2.5 py-0.5 text-[10px] font-black uppercase",
                      absenStatusBadgeClass(item.status),
                    )}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          )
        ) : member.riwayatKontribusi.length === 0 ? (
          <p className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
            Belum ada unggahan agenda atau catatan notulensi pada periode ini.
          </p>
        ) : (
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {member.riwayatKontribusi.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[var(--ink)]">
                    {item.judul}
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--gray)]">
                    {fmtTanggalPendek(item.tanggal)} · {item.peran}
                  </div>
                </div>
                <Badge variant="outline" className="shrink-0">
                  {item.jenis === "agenda" ? "Agenda" : "Notulensi"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </OsisPanel>
    </div>
  );
}
