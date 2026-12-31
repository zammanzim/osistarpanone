import * as React from "react";
import {
  Award,
  CalendarCheck,
  Coins,
  FileText,
  Printer,
  UserCheck,
} from "lucide-react";
import type { RaporThresholds } from "@/api/rapor";
import { fmtTanggalPendek } from "@/api/absensi";
import { cn, formatRupiah } from "@/lib/utils";
import { OsisRadarChart, OsisScoreGauge } from "@/components/osis/OsisCharts";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisDetailHero, OsisKvTile } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  raporStatusMeta,
  type RaporMemberSummary,
} from "./rapor-helpers";

export interface RaporDetailDialogProps {
  member: RaporMemberSummary | null;
  windowLabel: string;
  thresholds?: RaporThresholds;
  onClose: () => void;
  onPrintSingle: (member: RaporMemberSummary) => void;
}

type DetailTab = "ringkasan" | "absensi" | "kas_kontribusi";

function absenBadgeTone(status: string): string {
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

export function RaporDetailDialog({
  member,
  windowLabel,
  thresholds = { minAktif: 70, minCukup: 50 },
  onClose,
  onPrintSingle,
}: RaporDetailDialogProps) {
  const [tab, setTab] = React.useState<DetailTab>("ringkasan");

  React.useEffect(() => {
    if (member) setTab("ringkasan");
  }, [member]);

  const meta = member ? raporStatusMeta(member.status) : null;

  return (
    <OsisDetailDialog
      open={Boolean(member)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={member?.nama || "Detail Rapor"}
      subtitle={
        member
          ? `${member.jabatan} · Kelas ${member.kelas}${member.tahun ? ` · ${member.tahun}` : ""}`
          : undefined
      }
      icon={Award}
      iconTone={
        meta?.tone === "green"
          ? "green"
          : meta?.tone === "amber"
            ? "amber"
            : meta?.tone === "red"
              ? "red"
              : "yellow"
      }
      size="lg"
      footer={
        member ? (
          <Button
            variant="yellow"
            size="sm"
            onClick={() => onPrintSingle(member)}
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak Rapor
          </Button>
        ) : undefined
      }
    >
      {member && meta && (
        <div className="space-y-4">
          <OsisDetailHero
            tone={
              meta.tone === "green"
                ? "masuk"
                : meta.tone === "red"
                  ? "keluar"
                  : "yellow"
            }
            chips={
              <>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border-2 px-2.5 py-0.5 text-[10.5px] font-black uppercase shadow-[1.5px_1.5px_0_var(--sh)]",
                    meta.badgeClass,
                  )}
                >
                  {meta.label}
                </span>
                <Badge variant="outline">{windowLabel}</Badge>
                {member.isSaya && <Badge variant="dark">Saya</Badge>}
              </>
            }
            title={
              <div className="flex items-baseline justify-between gap-2">
                <span>Skor Keaktifan</span>
                <span className="tabular text-2xl font-black">
                  {member.skor !== null ? `${member.skor} / 100` : "—"}
                </span>
              </div>
            }
            subtitle="Rata-rata berbobot adaptif dari pilar yang tersedia."
          >
            <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
              <div
                className={cn("h-full", meta.barClass)}
                style={{
                  width: `${Math.max(0, Math.min(100, member.skor ?? 0))}%`,
                }}
              />
            </div>
          </OsisDetailHero>

          {/* Tab Internal */}
          <div className="grid grid-cols-3 gap-1 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-1">
            {(
              [
                ["ringkasan", "Ringkasan"],
                ["absensi", `Absensi (${member.riwayatAbsen.length})`],
                ["kas_kontribusi", "Kas & Kontribusi"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTab(val)}
                className={cn(
                  "rounded-[10px] px-2 py-1.5 text-[11px] font-black transition-colors truncate cursor-pointer",
                  tab === val
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)] border border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]"
                    : "text-[var(--gray)] hover:text-[var(--ink)]",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "ringkasan" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
              <div className="grid grid-cols-2 gap-2.5">
                <OsisKvTile
                  label="Kehadiran Rutin"
                  icon={CalendarCheck}
                  tone="blue"
                  value={
                    member.rutin.total > 0
                      ? `${member.rutin.skor}% (${member.rutin.hadir}H/${member.rutin.izin}I/${member.rutin.sakit}S/${member.rutin.alpha}A)`
                      : "Belum ada data"
                  }
                />
                <OsisKvTile
                  label="Kegiatan & Panitia"
                  icon={UserCheck}
                  tone="purple"
                  value={
                    member.kegiatan.total > 0
                      ? `${member.kegiatan.skor}% (${member.kegiatan.hadir}H/${member.kegiatan.izin}I/${member.kegiatan.sakit}S/${member.kegiatan.alpha}A)`
                      : "Belum ada data"
                  }
                />
                <OsisKvTile
                  label="Kepatuhan Kas"
                  icon={Coins}
                  tone="green"
                  value={
                    member.kasProg && member.kasProg.aktifKini > 0
                      ? `${member.kasProg.persen}% (${member.kasProg.lunasKini}/${member.kasProg.aktifKini} minggu)`
                      : "Belum ada tagihan"
                  }
                />
                <OsisKvTile
                  label="Kontribusi"
                  icon={FileText}
                  tone="yellow"
                  value={`${member.agendaCount} agenda · ${member.notulensiCount} notulensi`}
                />
              </div>

              {member.catatan.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
                    Catatan Pembinaan
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {member.catatan.map((c, idx) => (
                      <span
                        key={idx}
                        className={cn(
                          "inline-flex items-center rounded-full border-2 border-[var(--bd)] px-2.5 py-1 text-[11px] font-extrabold",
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
                </div>
              )}
            </div>
          )}

          {tab === "absensi" && (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {member.riwayatAbsen.length === 0 ? (
                <p className="py-6 text-center text-xs font-semibold text-[var(--gray)]">
                  Belum ada catatan absensi pada periode ini.
                </p>
              ) : (
                member.riwayatAbsen.map((item) => (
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
                        absenBadgeTone(item.status),
                      )}
                    >
                      {item.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "kas_kontribusi" && (
            <div className="space-y-4">
              <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 space-y-1.5 text-xs font-bold">
                <div className="text-[10.5px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
                  Status Uang Kas
                </div>
                {member.kasProg && member.kasProg.aktifKini > 0 ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-[var(--gray)]">Minggu Lunas</span>
                      <span className="tabular text-[var(--ink)]">
                        {member.kasProg.lunasKini} / {member.kasProg.aktifKini}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--gray)]">Total Setor</span>
                      <span className="tabular text-[var(--tone-green-fg)]">
                        {formatRupiah(member.kasProg.totalSetor)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--gray)]">Tunggakan</span>
                      <span className="tabular text-[var(--tone-red-fg)]">
                        {member.kasProg.tunggakanRp > 0
                          ? `${formatRupiah(member.kasProg.tunggakanRp)} (${member.kasProg.tunggakanMinggu} mgg)`
                          : "Rp0 (Lancar)"}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="font-semibold text-[var(--gray)]">
                    Belum ada tagihan uang kas aktif.
                  </p>
                )}
              </div>

              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                <div className="text-[10.5px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
                  Kontribusi Agenda &amp; Notulensi ({member.riwayatKontribusi.length})
                </div>
                {member.riwayatKontribusi.length === 0 ? (
                  <p className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                    Belum ada unggahan agenda atau notulensi pada periode ini.
                  </p>
                ) : (
                  member.riwayatKontribusi.map((k) => (
                    <div
                      key={k.id}
                      className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[var(--ink)]">
                          {k.judul}
                        </div>
                        <div className="text-[11px] font-semibold text-[var(--gray)]">
                          {fmtTanggalPendek(k.tanggal)} · {k.peran}
                        </div>
                      </div>
                      <Badge variant="outline" className="shrink-0">
                        {k.jenis === "agenda" ? "Agenda" : "Notulensi"}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </OsisDetailDialog>
  );
}
