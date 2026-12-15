import * as React from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Check,
  Clock,
  Copy,
  Dices,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Monitor,
  QrCode,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildAbsenPublikUrl,
  fmtJam,
  fmtTanggalPendek,
  labelAbsensiStatus,
  type AbsensiStatus,
  type QrSesiItem,
} from "@/api/absensi";
import {
  OsisPanel,
  OsisStatCard,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";
import {
  fmtCountdown,
  formatRekapWaDraft,
  generateRandomPin,
  sesiTitle,
  statusBadgeVariant,
  targetLabel,
  type QrRosterCandidate,
} from "../AbsensiQrShared";
import {
  downloadStyledQrPng,
  generateQrDataUrl,
  type ScanFeedback,
} from "./qr-runtime";
import { QrCameraScanner } from "./QrCameraScanner";
import { QrDraftListCard, type QrParticipantTab } from "./QrDraftListCard";

export interface QrActiveSessionViewProps {
  sesiAktif: QrSesiItem;
  allActiveDrafts: QrSesiItem[];
  nowMs: number;
  opMode: "tampil" | "scan";
  bigQr: boolean;
  opFeedback: ScanFeedback | null;
  roster: QrRosterCandidate[];
  participantTab: QrParticipantTab;
  onParticipantTabChange: (tab: QrParticipantTab) => void;
  draftBusy: boolean;
  savingAkses: boolean;
  resettingKode: boolean;
  refreshingDraft?: boolean;
  mobileTab: OsisMobileTab;
  onMobileTabChange: (t: OsisMobileTab) => void;
  onSelectSession: (sesi: QrSesiItem) => void;
  onRefresh: () => void;
  onSelectOpMode: (mode: "tampil" | "scan") => void;
  onToggleBigQr: () => void;
  onCloseBigQr: () => void;
  onScanKartuOp: (raw: string) => Promise<boolean>;
  onSetDraftItem: (params: {
    nama: string;
    status: AbsensiStatus;
    alasan: string;
    panitiaId?: number | null;
    tahun?: number | null;
  }) => Promise<boolean>;
  onHapusDraft: (draftId: number) => Promise<void>;
  onAturAkses: (params: {
    allowPublik: boolean;
    pinPublik: string | null;
  }) => Promise<void>;
  onResetKode: () => Promise<boolean>;
  onOpenEditJadwal: () => void;
  onOpenConfirmBatal: () => void;
  onOpenConfirmPublish: () => void;
}

export function QrActiveSessionView({
  sesiAktif,
  allActiveDrafts,
  nowMs,
  opMode,
  bigQr,
  opFeedback,
  roster,
  participantTab,
  onParticipantTabChange,
  draftBusy,
  savingAkses,
  resettingKode,
  refreshingDraft = false,
  mobileTab,
  onMobileTabChange,
  onSelectSession,
  onRefresh,
  onSelectOpMode,
  onToggleBigQr,
  onCloseBigQr,
  onScanKartuOp,
  onSetDraftItem,
  onHapusDraft,
  onAturAkses,
  onResetKode,
  onOpenEditJadwal,
  onOpenConfirmBatal,
  onOpenConfirmPublish,
}: QrActiveSessionViewProps) {
  const projectorOpen = Boolean(bigQr && opMode === "tampil");
  const isTerbuka = Boolean(sesiAktif.allow_publik);
  const kodeSesi = sesiAktif.kode_publik || "";
  const sesiUrl = kodeSesi ? buildAbsenPublikUrl(kodeSesi) : "";
  const shortSesiUrl = sesiUrl.replace(/^https?:\/\//, "");

  const [qrDataUrl, setQrDataUrl] = React.useState("");
  const [pinEnabled, setPinEnabled] = React.useState(
    Boolean(sesiAktif.pin_publik),
  );
  const [pinDraft, setPinDraft] = React.useState(sesiAktif.pin_publik || "");
  const [copiedKey, setCopiedKey] = React.useState<
    "link" | "chat" | "rekap" | null
  >(null);
  const [downloadingQr, setDownloadingQr] = React.useState(false);
  const [confirmResetKode, setConfirmResetKode] = React.useState(false);

  React.useEffect(() => {
    setPinEnabled(Boolean(sesiAktif.pin_publik));
    setPinDraft(sesiAktif.pin_publik || "");
  }, [sesiAktif.id, sesiAktif.pin_publik]);

  // 1 QR statis murni dari URL sesi (tanpa refresh 20 dtk!)
  React.useEffect(() => {
    let active = true;
    if (!sesiUrl) {
      setQrDataUrl("");
      return;
    }
    void generateQrDataUrl(sesiUrl, {
      width: projectorOpen ? 460 : 300,
      margin: 2,
      color: { dark: "#161214", light: "#ffffff" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [sesiUrl, projectorOpen]);

  const spacedPin = sesiAktif.pin_publik
    ? sesiAktif.pin_publik.split("").join(" ")
    : "";

  async function copyWithFeedback(
    text: string,
    key: "link" | "chat" | "rekap",
    msg: string,
  ) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(msg);
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur));
      }, 1800);
    } catch {
      toast.error("Gagal menyalin ke clipboard.");
    }
  }

  function handleCopyLink() {
    if (!sesiUrl) return;
    void copyWithFeedback(sesiUrl, "link", "Link absensi disalin!");
  }

  function handleCopyChat() {
    if (!sesiUrl) return;
    const judul = sesiTitle(sesiAktif);
    const teks = [
      `Absensi — ${judul}`,
      `Link absen: ${sesiUrl}`,
      sesiAktif.pin_publik
        ? "(Masukkan PIN yang tampil di layar operator)"
        : isTerbuka
          ? "Bisa langsung pilih nama dari daftar atau 1-klik pakai akun OSIS."
          : "Khusus pengurus OSIS (login akun OSIS untuk konfirmasi kehadiran).",
    ].join("\n");
    void copyWithFeedback(teks, "chat", "Teks undangan absen disalin!");
  }

  function handleCopyRekapWa() {
    const teks = formatRekapWaDraft(sesiAktif);
    void copyWithFeedback(
      teks,
      "rekap",
      `Rekap WA disalin (${sesiAktif.draft.length} orang)!`,
    );
  }

  async function handleDownloadQr() {
    if (!sesiUrl || downloadingQr) return;
    setDownloadingQr(true);
    try {
      await downloadStyledQrPng({
        qrText: sesiUrl,
        headerBadge: `${targetLabel(sesiAktif.target)} · ${fmtTanggalPendek(sesiAktif.tanggal)}`,
        title: sesiTitle(sesiAktif),
        subtitle: isTerbuka
          ? "Scan QR / buka link · Terbuka (bisa tanpa login)"
          : "Scan QR / buka link · Wajib Login Pengurus OSIS",
        footerText: shortSesiUrl,
        pin: sesiAktif.pin_publik,
        filename: `qr-absen-${kodeSesi.toLowerCase()}.png`,
      });
      toast.success("Gambar QR berhasil diunduh!");
    } catch (err) {
      toast.error(
        "Gagal mengunduh QR: " +
          (err instanceof Error ? err.message : "coba lagi"),
      );
    } finally {
      setDownloadingQr(false);
    }
  }

  const savedPin = (sesiAktif.pin_publik || "").trim().toUpperCase();
  const nextPinClean = pinEnabled ? pinDraft.trim().toUpperCase() : "";
  const pinDirty = nextPinClean !== savedPin;

  useOverlayBackClose(projectorOpen, onCloseBigQr);

  React.useEffect(() => {
    if (!projectorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseBigQr();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [projectorOpen, onCloseBigQr]);

  const totalTarget =
    sesiAktif.target === "panitia" && sesiAktif.panitia_total
      ? sesiAktif.panitia_total
      : roster.length > 0
        ? roster.length
        : 0;
  const progressText =
    totalTarget > 0
      ? `${sesiAktif.jumlah} / ${totalTarget}`
      : `${sesiAktif.jumlah}`;
  const progressPct =
    totalTarget > 0
      ? Math.min(100, Math.round((sesiAktif.jumlah / totalTarget) * 100))
      : 0;

  const recentFeed = React.useMemo(
    () => (sesiAktif.draft || []).slice(0, 5),
    [sesiAktif.draft],
  );

  const subtitleText = [
    targetLabel(sesiAktif.target),
    fmtTanggalPendek(sesiAktif.tanggal),
    sesiAktif.tahun_roster ? `Periode ${sesiAktif.tahun_roster}` : "",
    sesiAktif.auto_alpha ? "Auto-Alpha ON" : "Hadir saja",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <OsisWorkspace
        mainLabel={opMode === "tampil" ? "Layar QR" : "Scan Kartu"}
        sideLabel="Peserta & Kontrol"
        mainIcon={opMode === "tampil" ? QrCode : Camera}
        sideIcon={Users}
        sideBadge={sesiAktif.jumlah}
        tab={mobileTab}
        onTabChange={onMobileTabChange}
      >
        {/* RIGHT 30%: KPI + Session Switcher + Peserta (Masuk/Belum) + Akses & Kontrol */}
        <aside className="osis-side">
          <div className="osis-side-stats">
            <OsisStatCard
              label="Masuk Draft"
              value={progressText}
              sub={
                sesiAktif.target === "panitia"
                  ? "Panitia tercatat"
                  : `${sesiAktif.jumlah_hadir} hadir`
              }
              icon={Users}
              tone="green"
              surface="mint"
            />
            <OsisStatCard
              label="Auto-Publish"
              value={fmtCountdown(sesiAktif.publish_at, nowMs)}
              sub={`Jam ${fmtJam(sesiAktif.publish_at)}`}
              icon={Clock}
              tone="yellow"
              surface="amber"
              valueClassName="font-mono text-lg sm:text-xl"
            />
          </div>

          {allActiveDrafts.length > 1 && (
            <OsisPanel
              title="Sesi Aktif Lainnya"
              icon={Layers}
              iconTone="blue"
              contentClassName="p-3 space-y-1.5"
            >
              {allActiveDrafts.map((s) => {
                const isCurrent = Number(s.id) === Number(sesiAktif.id);
                return (
                  <button
                    key={`${s.target}-${s.id}`}
                    type="button"
                    onClick={() => onSelectSession(s)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-[11px] border-2 px-2.5 py-2 text-left text-xs transition-all cursor-pointer",
                      isCurrent
                        ? "border-[var(--bd)] bg-[var(--yellow)] font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper)] font-bold text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                    )}
                  >
                    <span className="truncate">{sesiTitle(s)}</span>
                    <Badge
                      variant={isCurrent ? "default" : "outline"}
                      className="shrink-0 px-1.5 py-0 text-[10px]"
                    >
                      {s.jumlah}
                    </Badge>
                  </button>
                );
              })}
            </OsisPanel>
          )}

          {/* Panel Peserta (Masuk / Belum Absen) */}
          <OsisPanel
            title="Daftar Peserta"
            subtitle={`Update otomatis · ${sesiAktif.draft.length} masuk`}
            icon={Users}
            iconTone="green"
            action={
              sesiAktif.draft.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  onClick={handleCopyRekapWa}
                  title="Salin rekap absensi format WhatsApp"
                >
                  {copiedKey === "rekap" ? (
                    <Check className="h-3.5 w-3.5 text-[var(--green)]" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" />
                  )}
                  <span>Rekap WA</span>
                </Button>
              ) : undefined
            }
            contentClassName="p-3.5"
          >
            <QrDraftListCard
              sesiAktif={sesiAktif}
              roster={roster}
              activeTab={participantTab}
              onActiveTabChange={onParticipantTabChange}
              busy={draftBusy}
              onSetDraftItem={onSetDraftItem}
              onHapusDraft={onHapusDraft}
            />
          </OsisPanel>

          {/* Panel Akses & PIN (Unified) */}
          <OsisPanel
            title="Akses &amp; PIN Sesi"
            subtitle={
              isTerbuka
                ? "Terbuka · Bisa tanpa login"
                : "Wajib Login Pengurus OSIS"
            }
            icon={ShieldCheck}
            iconTone={isTerbuka ? "yellow" : "ink"}
            contentClassName="p-3.5 space-y-2.5"
          >
            <div className="grid grid-cols-2 gap-1 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-1">
              <button
                type="button"
                disabled={savingAkses}
                onClick={() => {
                  if (!isTerbuka) return;
                  void onAturAkses({
                    allowPublik: false,
                    pinPublik: savedPin || null,
                  });
                }}
                className={cn(
                  "flex items-center justify-center gap-1 rounded-[8px] px-2 py-1.5 text-[11px] font-black transition-all cursor-pointer",
                  !isTerbuka
                    ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                    : "text-[var(--gray)] hover:text-[var(--ink)]",
                )}
              >
                <Lock className="h-3 w-3 shrink-0" />
                <span>Wajib Login</span>
              </button>
              <button
                type="button"
                disabled={savingAkses}
                onClick={() => {
                  if (isTerbuka) return;
                  void onAturAkses({
                    allowPublik: true,
                    pinPublik: savedPin || null,
                  });
                }}
                className={cn(
                  "flex items-center justify-center gap-1 rounded-[8px] px-2 py-1.5 text-[11px] font-black transition-all cursor-pointer",
                  isTerbuka
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                    : "text-[var(--gray)] hover:text-[var(--ink)]",
                )}
              >
                <Globe className="h-3 w-3 shrink-0" />
                <span>Terbuka</span>
              </button>
            </div>

            <div className="space-y-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)]">
                  <KeyRound className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Wajib PIN Sesi</span>
                </div>
                <Switch
                  checked={pinEnabled}
                  disabled={savingAkses}
                  onCheckedChange={(checked) => {
                    setPinEnabled(checked);
                    if (checked && !pinDraft.trim()) {
                      setPinDraft(generateRandomPin(4));
                    }
                    if (!checked && savedPin) {
                      void onAturAkses({
                        allowPublik: isTerbuka,
                        pinPublik: null,
                      });
                    }
                  }}
                />
              </div>

              {pinEnabled && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <Input
                      value={pinDraft}
                      onChange={(e) =>
                        setPinDraft(
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, "")
                            .slice(0, 8),
                        )
                      }
                      placeholder="cth: 4821"
                      maxLength={8}
                      className="h-8 bg-[var(--surface)] font-mono text-xs font-black tracking-[0.2em]"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0 bg-[var(--surface)] px-2"
                      onClick={() => setPinDraft(generateRandomPin(4))}
                      title="Acak PIN baru"
                    >
                      <Dices className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {pinDirty && (
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 w-full text-[11px]"
                      disabled={savingAkses}
                      onClick={() =>
                        void onAturAkses({
                          allowPublik: isTerbuka,
                          pinPublik: nextPinClean || null,
                        })
                      }
                    >
                      {savingAkses ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>Simpan PIN ({nextPinClean || "Hapus"})</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </OsisPanel>

          {/* Panel Kontrol Sesi */}
          <OsisPanel
            title="Kontrol Sesi"
            icon={SlidersHorizontal}
            iconTone="ink"
            contentClassName="p-3.5 space-y-2"
          >
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={onOpenConfirmPublish}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Publish Sekarang</span>
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenEditJadwal}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Jadwal</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-[var(--red)]"
                onClick={onOpenConfirmBatal}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Batalkan</span>
              </Button>
            </div>
          </OsisPanel>
        </aside>

        {/* LEFT 70%: Unified QR Stage or Operator Kartu Scanner */}
        <section className="osis-main">
          <OsisPanel
            title={sesiTitle(sesiAktif)}
            subtitle={subtitleText}
            icon={QrCode}
            iconTone="red"
            action={
              <div className="inline-flex items-center gap-1 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-0.5">
                <button
                  type="button"
                  onClick={() => onSelectOpMode("tampil")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[11px] font-black transition-all cursor-pointer",
                    opMode === "tampil"
                      ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                      : "text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Tampilkan QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectOpMode("scan")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[11px] font-black transition-all cursor-pointer",
                    opMode === "scan"
                      ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                      : "text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Scan Kartu</span>
                </button>
              </div>
            }
            contentClassName="p-4 sm:p-5"
          >
            {opMode === "tampil" ? (
              <div className="flex flex-col items-center gap-5 rounded-[18px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)]/60 px-4 py-6 sm:py-8">
                {/* Status Pills */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--bd)] bg-[var(--inv-bg)] px-3.5 py-1 text-[11px] font-black tracking-wider text-[var(--inv-fg)]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#38d97c]" />
                    <span>LIVE · KODE {kodeSesi || "..."}</span>
                  </div>
                  <div
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] px-3 py-1 text-[11px] font-black tracking-wider",
                      isTerbuka
                        ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                        : "bg-[var(--surface)] text-[var(--ink)]",
                    )}
                  >
                    {isTerbuka ? (
                      <>
                        <Globe className="h-3 w-3" />
                        <span>TERBUKA</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>WAJIB LOGIN OSIS</span>
                      </>
                    )}
                  </div>
                  {sesiAktif.pin_publik && (
                    <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--red)] px-3 py-1 text-[11px] font-black tracking-wider text-white">
                      <KeyRound className="h-3 w-3" />
                      <span>PIN AKTIF</span>
                    </div>
                  )}
                </div>

                {/* Single Static Session QR (No 20s refresh!) */}
                <div className="flex h-[272px] w-[272px] sm:h-[304px] sm:w-[304px] items-center justify-center rounded-[22px] border-[3px] border-[var(--bd)] bg-white p-4 shadow-[6px_6px_0_var(--sh)]">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="QR Absensi Sesi"
                      className="block h-60 w-60 sm:h-[268px] sm:w-[268px] rounded-lg"
                    />
                  ) : !kodeSesi ? (
                    <div className="max-w-[230px] text-center text-xs font-bold text-[var(--red)]">
                      Kode sesi belum tersedia. Jalankan migrasi SQL Absen QR v3
                      di Supabase atau klik Ganti Kode QR.
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-xs font-bold text-[var(--gray)]">
                      <Loader2 className="h-6 w-6 animate-spin text-[var(--red)]" />
                      <span>Menyiapkan QR Absensi...</span>
                    </div>
                  )}
                </div>

                {/* PIN Card (if enabled) */}
                {sesiAktif.pin_publik && (
                  <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)] px-4 py-3 text-[var(--inv-fg)] shadow-[4px_4px_0_var(--sh)]">
                    <div className="text-left">
                      <div className="text-[10px] font-black uppercase tracking-[0.14em] text-white/70">
                        PIN Sesi (Tampil di Layar)
                      </div>
                      <div className="text-[11px] font-semibold text-white/60">
                        Peserta memasukkan PIN ini saat konfirmasi absen
                      </div>
                    </div>
                    <div className="rounded-[10px] border-2 border-[var(--yellow)] bg-[var(--yellow)]/15 px-3 py-1 font-mono text-2xl font-black tracking-[0.22em] text-[var(--yellow)]">
                      {spacedPin}
                    </div>
                  </div>
                )}

                {/* Link & Share Card */}
                {sesiUrl && (
                  <div className="w-full max-w-md space-y-2.5 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3px_3px_0_var(--sh)]">
                    <div className="flex items-center justify-between gap-2 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--paper-2)] px-3 py-2">
                      <span className="truncate font-mono text-xs font-extrabold text-[var(--ink)]">
                        {shortSesiUrl}
                      </span>
                      <a
                        href={sesiUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-[11px] font-black text-[var(--red)] hover:underline"
                        title="Buka halaman absensi di tab baru"
                      >
                        <span>Buka</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="yellow"
                        size="sm"
                        onClick={handleCopyLink}
                      >
                        {copiedKey === "link" ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>Salin Link</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyChat}
                      >
                        {copiedKey === "chat" ? (
                          <Check className="h-3.5 w-3.5 text-[var(--green)]" />
                        ) : (
                          <MessageSquare className="h-3.5 w-3.5" />
                        )}
                        <span>Teks Chat / Meet</span>
                      </Button>
                    </div>
                    <p className="text-center text-[11px] font-semibold text-[var(--gray)]">
                      Scan pakai kamera HP biasa, scanner app, atau klik link di
                      chat Meet — semuanya membuka halaman absen yang sama.
                    </p>
                  </div>
                )}

                {/* Stage Action Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="dark"
                    size="sm"
                    onClick={onToggleBigQr}
                    disabled={!sesiUrl}
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Layar Proyektor / Meet</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleDownloadQr()}
                    disabled={!sesiUrl || downloadingQr}
                  >
                    {downloadingQr ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>Download QR</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onRefresh}
                    disabled={refreshingDraft}
                    title="Muat ulang daftar peserta masuk terbaru"
                  >
                    <RefreshCw
                      className={cn(
                        "h-3.5 w-3.5",
                        refreshingDraft && "animate-spin",
                      )}
                    />
                    <span>Refresh</span>
                  </Button>
                </div>

                {/* Subtle Reset Kode Action */}
                <button
                  type="button"
                  disabled={resettingKode}
                  onClick={() => setConfirmResetKode(true)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--gray)] hover:text-[var(--red)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={cn(
                      "h-3 w-3",
                      resettingKode && "animate-spin",
                    )}
                  />
                  <span>Ganti kode QR &amp; link sesi ini</span>
                </button>
              </div>
            ) : (
              <QrCameraScanner
                key={`op-scan-${sesiAktif.id}`}
                idleHint="Nyalakan kamera lalu arahkan ke Kartu ID permanen pengurus. Kamera tetap menyala untuk antrian berikutnya."
                onCodeDetected={onScanKartuOp}
                feedback={opFeedback}
              />
            )}
          </OsisPanel>
        </section>
      </OsisWorkspace>

      {/* Confirm Reset Kode QR */}
      <ConfirmDialog
        open={confirmResetKode}
        onOpenChange={setConfirmResetKode}
        title="Ganti Kode QR & Link Sesi?"
        description="QR dan link lama akan langsung tidak berlaku dan diganti dengan kode baru. Peserta yang sudah masuk draft tetap aman."
        confirmLabel="Ya, Ganti Kode"
        variant="default"
        loading={resettingKode}
        onConfirm={async () => {
          const ok = await onResetKode();
          if (ok) setConfirmResetKode(false);
        }}
      />

      {/* Fullscreen Unified Projector / Share Screen Overlay */}
      {projectorOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Layar Proyektor & Share Screen Absensi"
            data-state="open"
            className="fixed inset-0 z-[130] flex flex-col items-center justify-between gap-4 overflow-y-auto bg-[#120e10] p-4 sm:p-8 text-[#fffdfa]"
          >
            {/* Header Bar */}
            <div className="flex w-full max-w-5xl items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/25 bg-[var(--red)] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    Absensi QR Live
                  </span>
                  <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold">
                    {targetLabel(sesiAktif.target)}
                  </span>
                  <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[var(--yellow)]">
                    {isTerbuka ? "Terbuka (Tanpa Login)" : "Wajib Login OSIS"}
                  </span>
                </div>
                <h2 className="mt-1 truncate text-lg sm:text-2xl font-black tracking-tight">
                  {sesiTitle(sesiAktif)}
                </h2>
              </div>
              <Button
                type="button"
                variant="yellow"
                size="sm"
                onClick={onCloseBigQr}
                className="shrink-0"
              >
                <X className="h-4 w-4" />
                <span>Tutup</span>
              </Button>
            </div>

            {/* Center 2-Column Stage */}
            <div className="flex w-full max-w-5xl flex-col items-center justify-center gap-6 lg:flex-row lg:items-stretch lg:gap-8">
              {/* Left: Jumbo QR + Short URL */}
              <div className="flex flex-col items-center gap-4">
                <div className="flex shrink-0 items-center justify-center rounded-[26px] border-[4px] border-[var(--yellow)] bg-white p-4 sm:p-6 shadow-[8px_8px_0_rgba(255,209,26,0.35)]">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="QR Absensi Proyektor"
                      className="block h-[min(54vmin,380px)] w-[min(54vmin,380px)] rounded-xl"
                    />
                  ) : (
                    <div className="flex h-64 w-64 flex-col items-center justify-center gap-2 text-xs font-bold text-[#6f6668]">
                      <Loader2 className="h-8 w-8 animate-spin text-[var(--red)]" />
                      <span>Menyiapkan QR...</span>
                    </div>
                  )}
                </div>

                <div className="w-full max-w-[400px] space-y-2 rounded-[18px] border-2 border-white/20 bg-white/10 p-3.5 text-center">
                  <div className="break-all font-mono text-sm sm:text-base font-black text-white">
                    {shortSesiUrl}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      type="button"
                      variant="yellow"
                      size="sm"
                      onClick={handleCopyLink}
                    >
                      {copiedKey === "link" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>Salin Link</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                      onClick={handleCopyChat}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Salin Teks</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                      onClick={() => void handleDownloadQr()}
                      disabled={downloadingQr}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PNG</span>
                    </Button>
                  </div>
                </div>
              </div>

              {/* Right: PIN (if any) + Progress + Live Incoming Feed */}
              <div className="flex w-full max-w-md flex-col justify-between gap-4">
                {sesiAktif.pin_publik && (
                  <div className="w-full rounded-[20px] border-[3px] border-[var(--yellow)] bg-white/10 px-5 py-4 text-center lg:text-left shadow-[6px_6px_0_rgba(255,209,26,0.28)]">
                    <div className="flex items-center justify-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-white/75 lg:justify-start">
                      <KeyRound className="h-4 w-4 text-[var(--yellow)]" />
                      <span>PIN Absensi Sesi</span>
                    </div>
                    <div className="mt-1.5 font-mono text-4xl sm:text-5xl font-black tracking-[0.24em] text-[var(--yellow)]">
                      {spacedPin}
                    </div>
                  </div>
                )}

                {/* Progress Card */}
                <div className="rounded-[20px] border-2 border-white/20 bg-white/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-black uppercase tracking-wider text-white/75">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-[#38d97c]" />
                      <span>Progres Kehadiran</span>
                    </span>
                    <span className="font-mono text-base text-white">
                      {progressText}
                    </span>
                  </div>
                  {totalTarget > 0 && (
                    <div className="h-3 w-full overflow-hidden rounded-full border border-white/25 bg-white/15">
                      <div
                        className="h-full bg-[#38d97c] transition-[width] duration-500"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs font-bold text-white/75">
                    <span>{sesiAktif.jumlah_hadir} hadir</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[var(--yellow)]">
                      <Clock className="h-3.5 w-3.5" />
                      Tutup {fmtJam(sesiAktif.publish_at)} (
                      {fmtCountdown(sesiAktif.publish_at, nowMs)})
                    </span>
                  </div>
                </div>

                {/* Live Feed 5 Peserta Terbaru */}
                <div className="flex-1 rounded-[20px] border-2 border-white/20 bg-white/[0.06] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white/80">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#38d97c]" />
                      <span>Baru Masuk</span>
                    </span>
                    <span className="text-[11px] font-bold text-white/55">
                      Update otomatis
                    </span>
                  </div>
                  {recentFeed.length === 0 ? (
                    <div className="py-6 text-center text-xs font-semibold text-white/55">
                      Menunggu peserta scan QR atau membuka link...
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {recentFeed.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-2 rounded-[12px] border border-white/15 bg-white/10 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-extrabold text-white">
                              {d.nama}
                            </div>
                            {(d.kelas || d.angkatan_label) && (
                              <div className="truncate text-[10.5px] font-semibold text-white/60">
                                {[d.angkatan_label, d.kelas]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge
                              variant={statusBadgeVariant(d.status)}
                              className="px-1.5 py-0 text-[10px]"
                            >
                              {labelAbsensiStatus(d.status)}
                            </Badge>
                            <span className="font-mono text-[10.5px] font-bold text-white/70">
                              {fmtJam(d.scanned_at)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Guide */}
            <p className="text-center text-xs font-bold text-white/65">
              Scan QR pakai kamera HP biasa atau buka link di atas ·{" "}
              {isTerbuka
                ? "Terbuka untuk semua peserta"
                : "Khusus pengurus OSIS yang sudah login"}
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}
