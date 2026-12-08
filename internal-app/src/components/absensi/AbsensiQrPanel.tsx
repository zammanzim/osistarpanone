import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, CreditCard, Database, Layers, QrCode } from "lucide-react";
import { toast } from "sonner";
import {
  fmtJam,
  hariIniIso,
  labelAbsensiStatus,
  pesanQr,
  qrAbsenDraftHapus,
  qrAbsenDraftSet,
  qrAbsenScanKartu,
  qrAbsenScanSesi,
  qrAbsenSesiBatal,
  qrAbsenSesiBuat,
  qrAbsenSesiList,
  qrAbsenSesiPublish,
  qrAbsenSesiUbah,
  type AbsensiStatus,
  type QrDraftItem,
  type QrSesiItem,
  type QrTarget,
} from "@/api/absensi";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  sesiTitle,
  toLocalDateTimeVal,
  type QrAcaraInfo,
  type QrRosterCandidate,
  type QrTabId,
} from "./AbsensiQrShared";
import { playBeep, type ScanFeedback } from "./qr/qr-runtime";
import { QrActiveSessionView } from "./qr/QrActiveSessionView";
import { QrKartuTab } from "./qr/QrKartuTab";
import { QrScanTab } from "./qr/QrScanTab";
import { QrSessionListView } from "./qr/QrSessionListView";
import { useQrTokens } from "./qr/useQrTokens";

export type { QrAcaraInfo, QrRosterCandidate, QrTabId };

// ================= MODAL ABSEN QR UTAMA =================

export interface AbsensiQrPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: QrTabId;
  initialSesiId?: number | null;
  target: QrTarget;
  contextLabel: string;
  angkatanId: number | null;
  tahunRoster?: number | null;
  tahunOptions?: number[];
  tanggalDefault: string;
  kegiatanDefault?: string;
  acara?: QrAcaraInfo | null;
  roster: QrRosterCandidate[];
  onPublished: () => void;
}

export function AbsensiQrPanel({
  open,
  onOpenChange,
  initialTab,
  initialSesiId = null,
  target,
  contextLabel,
  angkatanId,
  tahunRoster = null,
  tahunOptions = [],
  tanggalDefault,
  kegiatanDefault = "",
  acara = null,
  roster,
  onPublished,
}: AbsensiQrPanelProps) {
  const { user, isSimulasi, simulasi, bisa, butuh } = useAuth();
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");
  const queryClient = useQueryClient();
  const canManage = bisa("absensi");

  const [tab, setTab] = React.useState<QrTabId>(canManage ? "kelola" : "scan");
  const [sesiAktifId, setSesiAktifId] = React.useState<number | null>(null);
  const [opMode, setOpMode] = React.useState<"tampil" | "scan">("tampil");
  const [bigQr, setBigQr] = React.useState(false);

  // Sync clock offset ref
  const clockOffsetRef = React.useRef(0);

  // Form buat sesi
  const [formTanggal, setFormTanggal] = React.useState(tanggalDefault);
  const [formKegiatan, setFormKegiatan] = React.useState(kegiatanDefault);
  const [formTahun, setFormTahun] = React.useState<string>(
    tahunRoster != null ? String(tahunRoster) : "__all__",
  );
  const [formPublish, setFormPublish] = React.useState(() =>
    toLocalDateTimeVal(new Date(Date.now() + 30 * 60_000)),
  );
  const [formPreset, setFormPreset] = React.useState<number | null>(30);
  const [formAutoAlpha, setFormAutoAlpha] = React.useState(false);
  const [creatingSesi, setCreatingSesi] = React.useState(false);

  // Manual draft picker
  const [manualOpen, setManualOpen] = React.useState(false);
  const [manualStatus, setManualStatus] =
    React.useState<AbsensiStatus>("hadir");
  const [manualAlasan, setManualAlasan] = React.useState("");
  const [manualQ, setManualQ] = React.useState("");
  const [manualBusy, setManualBusy] = React.useState(false);

  // Edit jadwal
  const [editJadwalOpen, setEditJadwalOpen] = React.useState(false);
  const [editPublish, setEditPublish] = React.useState("");
  const [editAutoAlpha, setEditAutoAlpha] = React.useState(false);
  const [savingJadwal, setSavingJadwal] = React.useState(false);

  // Confirm dialogs
  const [confirmPublish, setConfirmPublish] = React.useState(false);
  const [confirmBatal, setConfirmBatal] = React.useState(false);
  const [actionBusy, setActionBusy] = React.useState(false);

  // Scan feedback
  const [userFeedback, setUserFeedback] = React.useState<ScanFeedback | null>(
    null,
  );
  const [opFeedback, setOpFeedback] = React.useState<ScanFeedback | null>(null);

  const qrQueryKey = React.useMemo(
    () => ["qr-sesi-list", target, angkatanId ?? 0, acara?.id ?? 0],
    [target, angkatanId, acara?.id],
  );

  const {
    data: sesiData,
    isLoading: loadingSesi,
    refetch: refetchSesi,
  } = useQuery({
    queryKey: qrQueryKey,
    enabled: open && Boolean(user?.id),
    queryFn: async () => {
      if (!user) return { status: "ERR_NO_AUTH", sesi: [] };
      return qrAbsenSesiList({
        userId: user.id,
        target,
        angkatanId,
        acaraId: target === "panitia" ? (acara?.id ?? null) : null,
      });
    },
    refetchInterval:
      open && (tab === "kelola" || tab === "kartu") ? 5000 : false,
  });

  const belumMigrasi = sesiData?.status === "ERR_BELUM_MIGRASI";
  const sesiList = React.useMemo(
    () => (Array.isArray(sesiData?.sesi) ? sesiData.sesi : []),
    [sesiData?.sesi],
  );
  const draftList = React.useMemo(
    () => sesiList.filter((s) => s.status === "draft"),
    [sesiList],
  );
  const publishedList = React.useMemo(
    () => sesiList.filter((s) => s.status === "published").slice(0, 4),
    [sesiList],
  );

  const sesiAktif = React.useMemo(
    () =>
      sesiAktifId != null
        ? draftList.find((s) => Number(s.id) === Number(sesiAktifId)) || null
        : null,
    [draftList, sesiAktifId],
  );

  const draftListRef = React.useRef<QrSesiItem[]>([]);
  draftListRef.current = draftList;

  // Reset modal state saat dibuka
  React.useEffect(() => {
    if (!open) {
      setBigQr(false);
      setManualOpen(false);
      setEditJadwalOpen(false);
      setUserFeedback(null);
      setOpFeedback(null);
      return;
    }
    const desiredTab = initialTab || (canManage ? "kelola" : "scan");
    setTab(desiredTab === "kelola" && !canManage ? "scan" : desiredTab);
    setOpMode("tampil");
    setBigQr(false);
    setManualOpen(false);
    setEditJadwalOpen(false);
    setUserFeedback(null);
    setOpFeedback(null);
    setFormTanggal(tanggalDefault || hariIniIso());
    setFormKegiatan(kegiatanDefault || "");
    setFormTahun(tahunRoster != null ? String(tahunRoster) : "__all__");
    setFormPublish(
      toLocalDateTimeVal(
        new Date(Date.now() + clockOffsetRef.current + 30 * 60_000),
      ),
    );
    setFormPreset(30);
    setFormAutoAlpha(false);
    const currentDrafts = draftListRef.current;
    if (initialSesiId) {
      setSesiAktifId(initialSesiId);
    } else if (currentDrafts.length === 1) {
      setSesiAktifId(currentDrafts[0].id);
    } else {
      setSesiAktifId(null);
    }
  }, [
    open,
    initialTab,
    initialSesiId,
    canManage,
    tanggalDefault,
    kegiatanDefault,
    tahunRoster,
  ]);

  // Sync clock & handle auto-published notification
  React.useEffect(() => {
    if (!sesiData) return;
    if (sesiData.server_now) {
      const ms = new Date(sesiData.server_now).getTime();
      if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
    }
    if (Number(sesiData.auto_published || 0) > 0) {
      toast.success("Waktu sesi tiba! Draft QR otomatis masuk ke list absen.");
      onPublished();
    }
  }, [sesiData, onPublished]);

  // Clear sesiAktifId if it just got published or cancelled
  React.useEffect(() => {
    if (sesiAktifId != null && sesiData && !sesiAktif) {
      setSesiAktifId(null);
    }
  }, [sesiAktifId, sesiData, sesiAktif]);

  const {
    nowMs,
    sisaDetik,
    rotPct,
    sesiQrState,
    kartuQrState,
    resetSesiQr,
  } = useQrTokens({
    open,
    tab,
    opMode,
    sesiAktif,
    user,
    isSimulasiUser,
    bigQr,
    belumMigrasi,
    clockOffsetRef,
    onPublished,
    refetchSesi,
  });

  // ============ HANDLERS ============

  function applyPreset(minutes: number, isEdit: boolean) {
    const val = toLocalDateTimeVal(
      new Date(Date.now() + clockOffsetRef.current + minutes * 60_000),
    );
    if (isEdit) {
      setEditPublish(val);
    } else {
      setFormPublish(val);
      setFormPreset(minutes);
    }
  }

  async function handleBuatSesi(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !butuh("absensi") || creatingSesi) return;

    const isRosterTarget = target === "rutin" || target === "kegiatan";
    if (isRosterTarget && !formTanggal) {
      toast.error("Tanggal absen wajib diisi.");
      return;
    }
    if (target === "panitia" && !acara?.id) {
      toast.error("Pilih acara panitia dulu.");
      return;
    }
    const pubDate = formPublish ? new Date(formPublish) : null;
    if (!pubDate || Number.isNaN(pubDate.getTime())) {
      toast.error("Waktu publish wajib diisi dengan benar.");
      return;
    }

    setCreatingSesi(true);
    try {
      const parsedTahun =
        isRosterTarget && formTahun !== "__all__"
          ? parseInt(formTahun, 10)
          : null;
      const r = await qrAbsenSesiBuat({
        userId: user.id,
        target,
        tanggal: isRosterTarget ? formTanggal : acara?.tanggal || tanggalDefault,
        kegiatan: isRosterTarget
          ? formKegiatan.slice(0, 120)
          : acara?.nama_acara || "",
        publishAt: pubDate.toISOString(),
        autoAlpha: formAutoAlpha,
        tahunRoster: Number.isFinite(parsedTahun) ? parsedTahun : null,
        acaraId: target === "panitia" ? (acara?.id ?? null) : null,
        angkatanId,
      });

      if (r.status !== "OK" || !r.sesi_id) {
        toast.error(pesanQr(r.status));
        return;
      }
      if (r.server_now) {
        const ms = new Date(r.server_now).getTime();
        if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
      }
      toast.success("Sesi Draft QR dimulai!");
      void aktivitasCatat(
        "mulai_sesi_qr",
        "Absensi QR",
        `${target}: ${formKegiatan || acara?.nama_acara || formTanggal}`,
        user,
      );
      resetSesiQr();
      setSesiAktifId(Number(r.sesi_id));
      setOpMode("tampil");
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal membuat sesi QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setCreatingSesi(false);
    }
  }

  async function handleSimpanJadwal() {
    if (!user || !sesiAktif || !butuh("absensi") || savingJadwal) return;
    const pubDate = editPublish ? new Date(editPublish) : null;
    if (!pubDate || Number.isNaN(pubDate.getTime())) {
      toast.error("Format waktu publish tidak valid.");
      return;
    }

    setSavingJadwal(true);
    try {
      const r = await qrAbsenSesiUbah({
        userId: user.id,
        sesiId: sesiAktif.id,
        publishAt: pubDate.toISOString(),
        autoAlpha: editAutoAlpha,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Jadwal publish diperbarui.");
      setEditJadwalOpen(false);
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal ubah jadwal: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setSavingJadwal(false);
    }
  }

  async function handleTambahManual(item: QrRosterCandidate) {
    if (!user || !sesiAktif || !butuh("absensi") || manualBusy) return;
    setManualBusy(true);
    try {
      const r = await qrAbsenDraftSet({
        userId: user.id,
        sesiId: sesiAktif.id,
        nama: item.nama,
        status: manualStatus,
        alasan: manualAlasan.slice(0, 200),
        panitiaId: item.panitiaId,
        tahun: item.tahun,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success(`${item.nama} masuk draft (${manualStatus}).`);
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal tambah ke draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setManualBusy(false);
    }
  }

  async function handleCycleDraftStatus(row: QrDraftItem) {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    const order: AbsensiStatus[] = ["hadir", "izin", "sakit", "alpha"];
    const next = order[(order.indexOf(row.status) + 1) % order.length];
    try {
      const r = await qrAbsenDraftSet({
        userId: user.id,
        sesiId: sesiAktif.id,
        nama: row.nama,
        status: next,
        alasan: next === "hadir" ? "" : row.alasan || "",
        panitiaId: row.panitia_id,
        tahun: row.tahun,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.info(`${row.nama} diubah ke ${labelAbsensiStatus(next)}.`);
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal ubah status: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    }
  }

  async function handleHapusDraft(draftId: number) {
    if (!user || !butuh("absensi")) return;
    try {
      const r = await qrAbsenDraftHapus({ userId: user.id, draftId });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Dihapus dari draft.");
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal hapus draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    }
  }

  async function handlePublishSekarang() {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    setActionBusy(true);
    try {
      const r = await qrAbsenSesiPublish({
        userId: user.id,
        sesiId: sesiAktif.id,
      });
      if (r.status !== "OK" && r.status !== "OK_SUDAH") {
        toast.error(pesanQr(r.status));
        return;
      }
      const rk = r.ringkasan || {};
      toast.success(
        `Berhasil dipublish! ${rk.hadir || 0} hadir` +
          (rk.alpha ? `, ${rk.alpha} alpha` : "") +
          (rk.izin ? `, ${rk.izin} izin` : "") +
          (rk.sakit ? `, ${rk.sakit} sakit` : "") +
          ".",
      );
      void aktivitasCatat(
        "publish_sesi_qr",
        "Absensi QR",
        sesiTitle(sesiAktif),
        user,
      );
      setConfirmPublish(false);
      setSesiAktifId(null);
      onPublished();
      void queryClient.invalidateQueries({ queryKey: ["qr-sesi-list"] });
    } catch (err) {
      toast.error(
        "Gagal publish draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleBatalkanDraft() {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    setActionBusy(true);
    try {
      const r = await qrAbsenSesiBatal({
        userId: user.id,
        sesiId: sesiAktif.id,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Draft QR dibatalkan.");
      setConfirmBatal(false);
      setSesiAktifId(null);
      void queryClient.invalidateQueries({ queryKey: ["qr-sesi-list"] });
    } catch (err) {
      toast.error(
        "Gagal batalkan draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setActionBusy(false);
    }
  }

  // Mode 1 (User scan QR Sesi operator)
  async function handleScanSesiUser(raw: string): Promise<boolean> {
    if (!raw.startsWith("QR1|S|")) {
      const msg = raw.startsWith("QR1|U|")
        ? pesanQr("ERR_BUKAN_QR_SESI")
        : pesanQr("ERR_TOKEN");
      playBeep(false);
      setUserFeedback({ kind: "err", title: "QR tidak sesuai", desc: msg });
      return false;
    }

    try {
      const r = await qrAbsenScanSesi(raw);
      if (r.status === "OK" || r.status === "OK_SUDAH") {
        playBeep(true);
        try {
          navigator.vibrate?.(70);
        } catch {
          // ignore
        }
        const keg = r.kegiatan || "Sesi Absen";
        const pubJam = fmtJam(r.publish_at);
        const title =
          r.status === "OK"
            ? `Masuk draft! (${r.nama || "-"})`
            : `Kamu sudah di draft (${r.nama || "-"})`;
        setUserFeedback({
          kind: r.status === "OK" ? "ok" : "info",
          title,
          desc: `${keg} · Masuk ke list absen otomatis jam ${pubJam}.`,
        });
        if (r.status === "OK") toast.success(title);
        else toast.info(title);
        void aktivitasCatat(
          "absen_qr_scan_sesi",
          "Absensi QR",
          String(r.nama || ""),
          user,
        );
        void refetchSesi();
        return true; // matikan kamera setelah user sendiri berhasil absen
      }

      playBeep(false);
      const msg = pesanQr(r.status, r);
      setUserFeedback({ kind: "err", title: "Gagal absen", desc: msg });
      toast.error(msg);
      return false;
    } catch (err) {
      toast.error(
        "Gagal memproses QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
      return false;
    }
  }

  // Mode 2 (Operator scan Kartu QR user)
  async function handleScanKartuOp(raw: string): Promise<boolean> {
    if (!user || !sesiAktif) return false;
    if (!raw.startsWith("QR1|U|")) {
      const msg = raw.startsWith("QR1|S|")
        ? pesanQr("ERR_BUKAN_KARTU")
        : pesanQr("ERR_TOKEN");
      playBeep(false);
      setOpFeedback({ kind: "err", title: "QR tidak sesuai", desc: msg });
      return false;
    }

    try {
      const r = await qrAbsenScanKartu({
        userId: user.id,
        sesiId: sesiAktif.id,
        token: raw,
      });
      if (r.status === "OK" || r.status === "OK_SUDAH") {
        playBeep(true);
        try {
          navigator.vibrate?.(60);
        } catch {
          // ignore
        }
        const title =
          (r.status === "OK" ? "Masuk draft: " : "Sudah di draft: ") +
          (r.nama || "-");
        setOpFeedback({
          kind: r.status === "OK" ? "ok" : "info",
          title,
          desc: r.kelas ? `Kelas ${r.kelas}` : "Tersimpan di draft sesi ini.",
        });
        if (r.status === "OK") toast.success(title);
        else toast.info(title);
        void aktivitasCatat(
          "absen_qr_scan_kartu",
          "Absensi QR",
          String(r.nama || ""),
          user,
        );
        void refetchSesi();
        return false; // tetap nyala untuk scan pengurus berikutnya
      }

      playBeep(false);
      const msg = pesanQr(r.status, r);
      setOpFeedback({
        kind: "err",
        title: r.nama || "Gagal scan kartu",
        desc: msg,
      });
      toast.error(msg);
      return false;
    } catch (err) {
      toast.error(
        "Gagal memproses QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
      return false;
    }
  }

  const sudahDraftSaya = React.useMemo(
    () => (isSimulasiUser ? [] : draftList.filter((s) => Boolean(s.saya_status))),
    [draftList, isSimulasiUser],
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            "max-h-[92vh] overflow-y-auto p-5 sm:p-6",
            bigQr ? "max-w-3xl" : "max-w-2xl",
          )}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]">
                <QrCode className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle>Absen QR Dinamis</DialogTitle>
                <DialogDescription className="truncate">
                  {contextLabel}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Top Navigation Tabs */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {canManage && (
              <Button
                type="button"
                variant={tab === "kelola" ? "default" : "outline"}
                size="sm"
                className="flex-1"
                onClick={() => {
                  setTab("kelola");
                  setBigQr(false);
                }}
              >
                <Layers className="h-4 w-4" />
                <span>QR Sesi &amp; Draft</span>
              </Button>
            )}
            <Button
              type="button"
              variant={tab === "scan" ? "default" : "outline"}
              size="sm"
              className="flex-1"
              onClick={() => {
                setTab("scan");
                setBigQr(false);
              }}
            >
              <Camera className="h-4 w-4" />
              <span>Scan QR</span>
            </Button>
            <Button
              type="button"
              variant={tab === "kartu" ? "default" : "outline"}
              size="sm"
              className="col-span-2 sm:col-span-1 flex-1"
              onClick={() => {
                setTab("kartu");
                setBigQr(false);
              }}
            >
              <CreditCard className="h-4 w-4" />
              <span>Kartu QR Saya</span>
            </Button>
          </div>

          {/* Migration Missing Notice */}
          {belumMigrasi ? (
            <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-6 text-center space-y-2">
              <Database className="mx-auto h-9 w-9 text-[var(--red)]" />
              <div className="text-sm font-black">
                Tabel Absen QR v2 belum dipasang di Supabase
              </div>
              <p className="text-xs font-semibold text-[var(--gray)]">
                Jalankan file{" "}
                <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink)]">
                  database/migrations/migrasi-absensi-qr-v2.sql
                </code>{" "}
                di Supabase SQL Editor dulu agar fitur Absen QR aktif.
              </p>
            </div>
          ) : tab === "kelola" && canManage ? (
            /* =================== TAB 1: OPERATOR QR SESI & DRAFT =================== */
            sesiAktif ? (
              <QrActiveSessionView
                sesiAktif={sesiAktif}
                nowMs={nowMs}
                sisaDetik={sisaDetik}
                rotPct={rotPct}
                opMode={opMode}
                bigQr={bigQr}
                sesiQrState={sesiQrState}
                opFeedback={opFeedback}
                roster={roster}
                manualOpen={manualOpen}
                manualStatus={manualStatus}
                manualAlasan={manualAlasan}
                manualQ={manualQ}
                manualBusy={manualBusy}
                editJadwalOpen={editJadwalOpen}
                editPublish={editPublish}
                editAutoAlpha={editAutoAlpha}
                savingJadwal={savingJadwal}
                onBackToList={() => {
                  setSesiAktifId(null);
                  setBigQr(false);
                  setManualOpen(false);
                  setEditJadwalOpen(false);
                }}
                onRefresh={() => void refetchSesi()}
                onSelectOpMode={(mode) => {
                  setOpMode(mode);
                  if (mode === "scan") setBigQr(false);
                  setOpFeedback(null);
                }}
                onToggleBigQr={() => setBigQr((v) => !v)}
                onScanKartuOp={handleScanKartuOp}
                onToggleManual={() => {
                  setManualOpen((v) => !v);
                  setManualQ("");
                }}
                onManualStatusChange={setManualStatus}
                onManualAlasanChange={setManualAlasan}
                onManualQChange={setManualQ}
                onTambahManual={handleTambahManual}
                onCycleDraftStatus={handleCycleDraftStatus}
                onHapusDraft={handleHapusDraft}
                onToggleEditJadwal={() => {
                  if (!editJadwalOpen) {
                    setEditPublish(
                      toLocalDateTimeVal(new Date(sesiAktif.publish_at)),
                    );
                    setEditAutoAlpha(sesiAktif.auto_alpha);
                  }
                  setEditJadwalOpen((v) => !v);
                }}
                onEditPublishChange={setEditPublish}
                onEditAutoAlphaChange={setEditAutoAlpha}
                onApplyEditPreset={(minutes) => applyPreset(minutes, true)}
                onSimpanJadwal={handleSimpanJadwal}
                onOpenConfirmBatal={() => setConfirmBatal(true)}
                onOpenConfirmPublish={() => setConfirmPublish(true)}
              />
            ) : (
              /* Session List & Create New Draft Form */
              <QrSessionListView
                target={target}
                acara={acara}
                rosterCount={roster.length}
                tahunOptions={tahunOptions}
                loadingSesi={loadingSesi}
                sesiListLength={sesiList.length}
                draftList={draftList}
                publishedList={publishedList}
                nowMs={nowMs}
                formTanggal={formTanggal}
                formKegiatan={formKegiatan}
                formTahun={formTahun}
                formPublish={formPublish}
                formPreset={formPreset}
                formAutoAlpha={formAutoAlpha}
                creatingSesi={creatingSesi}
                onSelectDraft={(sesiId) => {
                  resetSesiQr();
                  setSesiAktifId(sesiId);
                  setOpMode("tampil");
                }}
                onFormTanggalChange={setFormTanggal}
                onFormKegiatanChange={setFormKegiatan}
                onFormTahunChange={setFormTahun}
                onFormPublishChange={(v) => {
                  setFormPublish(v);
                  setFormPreset(null);
                }}
                onApplyFormPreset={(minutes) => applyPreset(minutes, false)}
                onFormAutoAlphaChange={setFormAutoAlpha}
                onBuatSesi={handleBuatSesi}
              />
            )
          ) : tab === "kartu" ? (
            /* =================== TAB 3: KARTU QR SAYA =================== */
            <QrKartuTab
              kartuQrState={kartuQrState}
              fallbackNama={user?.nama}
              sudahDraftSaya={sudahDraftSaya}
              sisaDetik={sisaDetik}
              rotPct={rotPct}
            />
          ) : (
            /* =================== TAB 2: SCAN QR (USER) =================== */
            <QrScanTab
              draftCount={draftList.length}
              onScanSesiUser={handleScanSesiUser}
              feedback={userFeedback}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publish Draft Sekarang?"
        description={
          sesiAktif
            ? `Publish draft "${sesiTitle(sesiAktif)}" sekarang (${sesiAktif.jumlah} di draft)?\n\n${
                sesiAktif.auto_alpha
                  ? "Auto-Alpha AKTIF: yang belum ada di draft akan langsung dicatat Alpha."
                  : "Hanya daftar di draft yang akan dimasukkan ke list absen."
              }`
            : ""
        }
        confirmLabel="Publish Sekarang"
        variant="default"
        loading={actionBusy}
        onConfirm={handlePublishSekarang}
      />

      <ConfirmDialog
        open={confirmBatal}
        onOpenChange={setConfirmBatal}
        title="Batalkan & Hapus Draft QR?"
        description="Semua data sementara di draft ini akan dihapus dan tidak akan dimasukkan ke list absen."
        confirmLabel="Ya, Batalkan Draft"
        variant="destructive"
        loading={actionBusy}
        onConfirm={handleBatalkanDraft}
      />
    </>
  );
}
