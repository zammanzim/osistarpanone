import * as React from "react";
import QRCode from "qrcode";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Megaphone,
  PauseCircle,
  Play,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  UserPlus,
  Users,
  Vote,
} from "lucide-react";
import { toast } from "sonner";
import {
  buatSesiBilikPemilihan,
  fetchPemilihanPemilihList,
  fetchPemilihanRekap,
  getPemilihanFotoUrl,
  setPemilihanStatus,
  translatePemilihanError,
  type PemilihanBilikSesiResponse,
  type PemilihanStatus,
} from "@/api/pemilihan";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import {
  buildBilikUrl,
  exportRekapCsv,
  PEMILIHAN_MODE_META,
  PEMILIHAN_STATUS_META,
} from "@/components/pemilihan/pemilihan-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export type PemilihanMonitorTab = "rekap" | "bilik";

interface PemilihanMonitorViewProps {
  userId: number;
  pemilihanId: number;
  activeTab: PemilihanMonitorTab;
  onTabChange: (tab: PemilihanMonitorTab) => void;
  onBack: () => void;
  onOpenEdit: () => void;
  onOpenShare: (info: {
    id: number;
    kode: string;
    judul: string;
    status: PemilihanStatus;
    boleh_lihat_hasil: boolean;
  }) => void;
}

export function PemilihanMonitorView({
  userId,
  pemilihanId,
  activeTab,
  onTabChange,
  onBack,
  onOpenEdit,
  onOpenShare,
}: PemilihanMonitorViewProps) {
  const queryClient = useQueryClient();
  const [autoRefresh, setAutoRefresh] = React.useState(true);
  const [statusConfirm, setStatusConfirm] = React.useState<PemilihanStatus | null>(
    null,
  );
  const [searchDpt, setSearchDpt] = React.useState("");
  const [walkNama, setWalkNama] = React.useState("");
  const [walkKelas, setWalkKelas] = React.useState("");
  const [activeBilik, setActiveBilik] =
    React.useState<PemilihanBilikSesiResponse | null>(null);
  const [bilikQr, setBilikQr] = React.useState("");

  const rekapQuery = useQuery({
    queryKey: ["pemilihan-rekap", pemilihanId],
    queryFn: () => fetchPemilihanRekap(userId, pemilihanId),
    enabled: Boolean(userId && pemilihanId),
    refetchInterval: autoRefresh ? 10_000 : false,
  });

  const pemilihQuery = useQuery({
    queryKey: ["pemilihan-pemilih", pemilihanId],
    queryFn: () => fetchPemilihanPemilihList(userId, pemilihanId),
    enabled: Boolean(userId && pemilihanId && activeTab === "bilik"),
    refetchInterval: autoRefresh && activeTab === "bilik" ? 10_000 : false,
  });

  const ev = rekapQuery.data?.event;

  React.useEffect(() => {
    if (!activeBilik || !ev) {
      setBilikQr("");
      return;
    }
    const url = buildBilikUrl(ev.kode, activeBilik.token);
    let alive = true;
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: "#161112", light: "#ffffff" },
    })
      .then((d) => {
        if (alive) setBilikQr(d);
      })
      .catch(() => {
        if (alive) setBilikQr("");
      });
    return () => {
      alive = false;
    };
  }, [activeBilik, ev]);

  const statusMut = useMutation({
    mutationFn: (st: PemilihanStatus) =>
      setPemilihanStatus(userId, pemilihanId, st),
    onSuccess: (_res, st) => {
      toast.success(
        `Status pemilihan diubah menjadi ${PEMILIHAN_STATUS_META[st].label}.`,
      );
      setStatusConfirm(null);
      void queryClient.invalidateQueries({
        queryKey: ["pemilihan-rekap", pemilihanId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["pemilihan-detail", pemilihanId],
      });
      void queryClient.invalidateQueries({ queryKey: ["pemilihan-list"] });
    },
    onError: (err) => toast.error(translatePemilihanError(err)),
  });

  const bilikMut = useMutation({
    mutationFn: (opts: { pemilihId?: number | null; nama?: string; kelas?: string }) =>
      buatSesiBilikPemilihan(userId, pemilihanId, opts),
    onSuccess: (res) => {
      setActiveBilik(res);
      setWalkNama("");
      setWalkKelas("");
      void queryClient.invalidateQueries({
        queryKey: ["pemilihan-pemilih", pemilihanId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["pemilihan-rekap", pemilihanId],
      });
    },
    onError: (err) => toast.error(translatePemilihanError(err)),
  });

  const filteredDpt = React.useMemo(() => {
    const rows = pemilihQuery.data?.pemilih ?? [];
    const kw = searchDpt.trim().toLowerCase();
    if (!kw) return rows;
    return rows.filter(
      (r) =>
        r.nama.toLowerCase().includes(kw) ||
        r.kelas.toLowerCase().includes(kw) ||
        r.nis.toLowerCase().includes(kw) ||
        r.token.toLowerCase().includes(kw),
    );
  }, [pemilihQuery.data?.pemilih, searchDpt]);

  if (rekapQuery.isLoading) {
    return (
      <div className="flex items-center justify-center rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card py-16 text-sm font-bold text-[var(--gray)]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Memuat Control Room & rekap suara...
      </div>
    );
  }

  if (rekapQuery.isError || !rekapQuery.data || !ev) {
    return (
      <div className="rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card p-6 text-center">
        <div className="text-sm font-black text-[var(--red)]">
          {translatePemilihanError(rekapQuery.error)}
        </div>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </Button>
      </div>
    );
  }

  const rekap = rekapQuery.data;
  const stMeta = PEMILIHAN_STATUS_META[ev.status];
  const pctPartisipasi =
    rekap.total_pemilih > 0
      ? Math.round((rekap.total_sudah_memilih * 1000) / rekap.total_pemilih) / 10
      : 0;

  return (
    <div className="space-y-4">
      {/* Control Header */}
      <div className="flex flex-col gap-3 rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card p-4 shadow-[4px_4px_0_var(--sh)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Button type="button" variant="outline" size="icon" onClick={onBack}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-black text-[var(--ink)]">
                  {ev.judul}
                </h2>
                <Badge className={cn("border", stMeta.className)}>
                  {stMeta.label}
                </Badge>
              </div>
              <div className="text-xs font-bold text-[var(--gray)]">
                Kode: <span className="font-mono text-[var(--ink)]">{ev.kode}</span> ·{" "}
                {PEMILIHAN_MODE_META[ev.mode_verifikasi].short} · Hasil publik:{" "}
                {ev.boleh_lihat_hasil ? "Terbuka" : "Terkunci"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--paper-soft)] px-2.5 py-1.5 text-[11px] font-extrabold">
              <Switch
                checked={autoRefresh}
                onCheckedChange={setAutoRefresh}
              />
              <span>Auto 10d</span>
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void rekapQuery.refetch();
                if (activeTab === "bilik") void pemilihQuery.refetch();
              }}
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  rekapQuery.isFetching && "animate-spin",
                )}
              />
              <span>Refresh</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onOpenEdit}>
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onOpenShare({
                  id: ev.id,
                  kode: ev.kode,
                  judul: ev.judul,
                  status: ev.status,
                  boleh_lihat_hasil: ev.boleh_lihat_hasil,
                })
              }
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Bagikan</span>
            </Button>
          </div>
        </div>

        {/* Tombol status cepat */}
        <div className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-[var(--line)] pt-3">
          <span className="mr-1 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
            Kontrol Status:
          </span>
          {ev.status !== "aktif" && (
            <Button
              type="button"
              size="sm"
              onClick={() => setStatusConfirm("aktif")}
              disabled={statusMut.isPending}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Buka Pemungutan</span>
            </Button>
          )}
          {ev.status === "aktif" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setStatusConfirm("ditutup")}
              disabled={statusMut.isPending}
            >
              <PauseCircle className="h-3.5 w-3.5" />
              <span>Tutup Pemungutan</span>
            </Button>
          )}
          {ev.status !== "diumumkan" && (
            <Button
              type="button"
              size="sm"
              variant="yellow"
              onClick={() => setStatusConfirm("diumumkan")}
              disabled={statusMut.isPending}
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Umumkan Hasil</span>
            </Button>
          )}
          {ev.status !== "draft" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setStatusConfirm("draft")}
              disabled={statusMut.isPending}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Kembalikan Draft</span>
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="ml-auto"
            onClick={() => exportRekapCsv(rekap)}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Tab */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onTabChange("rekap")}
          className={cn(
            "inline-flex items-center gap-2 rounded-[12px] border-[2.5px] border-[var(--bd)] px-3.5 py-2 text-xs font-black transition-all",
            activeTab === "rekap"
              ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
              : "bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--paper-soft)]",
          )}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Rekap & Partisipasi</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange("bilik")}
          className={cn(
            "inline-flex items-center gap-2 rounded-[12px] border-[2.5px] border-[var(--bd)] px-3.5 py-2 text-xs font-black transition-all",
            activeTab === "bilik"
              ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
              : "bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--paper-soft)]",
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Operator Bilik TPS</span>
        </button>
      </div>

      {activeTab === "rekap" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <OsisStatCard
              label="Suara Masuk"
              value={rekap.total_suara_masuk}
              icon={Vote}
              tone="yellow"
              surface="yellow"
            />
            <OsisStatCard
              label="Total Pemilih"
              value={
                ev.mode_verifikasi === "terbuka"
                  ? "Terbuka"
                  : rekap.total_pemilih
              }
              icon={Users}
              tone="blue"
            />
            <OsisStatCard
              label="Sudah Memilih"
              value={rekap.total_sudah_memilih}
              icon={CheckCircle2}
              tone="green"
              surface="mint"
            />
            <OsisStatCard
              label="Partisipasi"
              value={
                ev.mode_verifikasi === "terbuka" ? "—" : `${pctPartisipasi}%`
              }
              icon={BarChart3}
              tone="purple"
            />
          </div>

          {rekap.posisi.map((pos) => {
            const topSuara = Math.max(0, ...pos.kandidat.map((k) => k.suara));
            return (
              <OsisPanel
                key={pos.id}
                title={pos.nama}
                subtitle={`${pos.total_pilih} total pilihan · ${pos.pemilih_mengisi} surat suara terisi${pos.abstain > 0 ? ` · ${pos.abstain} abstain` : ""}`}
                icon={Vote}
                iconTone="yellow"
              >
                <div className="space-y-3">
                  {pos.kandidat.map((k) => {
                    const isLead = topSuara > 0 && k.suara === topSuara;
                    const fotoUrl = getPemilihanFotoUrl(k.foto_path);
                    return (
                      <div
                        key={k.id}
                        className={cn(
                          "rounded-[14px] border-2 border-[var(--bd)] p-3",
                          isLead
                            ? "bg-[var(--tone-green-bg)]/40"
                            : "bg-[var(--paper-soft)]",
                        )}
                      >
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[10px] border-2 border-[var(--bd)] bg-[var(--card)]">
                              {fotoUrl ? (
                                <img
                                  src={fotoUrl}
                                  alt={k.nama}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-xs font-black">
                                  {String(k.no_urut).padStart(2, "0")}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded-[6px] border border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.5 text-[10px] font-black text-[var(--on-yellow)]">
                                  {String(k.no_urut).padStart(2, "0")}
                                </span>
                                <span className="truncate text-sm font-black text-[var(--ink)]">
                                  {k.nama}
                                </span>
                              </div>
                              {k.subjudul && (
                                <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                                  {k.subjudul}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular">
                            <div className="text-lg font-black leading-none text-[var(--ink)]">
                              {k.persen}%
                            </div>
                            <div className="text-[11px] font-bold text-[var(--gray)]">
                              {k.suara} suara
                            </div>
                          </div>
                        </div>
                        <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--card)]">
                          <div
                            className={cn(
                              "h-full transition-all duration-500",
                              isLead ? "bg-[var(--green,#1a7f37)]" : "bg-[var(--yellow)]",
                            )}
                            style={{ width: `${Math.min(100, Math.max(0, k.persen))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </OsisPanel>
            );
          })}

          {rekap.partisipasi_kelas.length > 0 && (
            <OsisPanel
              title="Partisipasi per Kelas"
              subtitle="Pantau kelas yang belum selesai memilih agar panitia bisa jemput bola."
              icon={Users}
              iconTone="blue"
            >
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {rekap.partisipasi_kelas.map((pk) => {
                  const pct =
                    pk.total > 0 ? Math.round((pk.sudah * 100) / pk.total) : 0;
                  return (
                    <div
                      key={pk.kelas}
                      className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-soft)] p-3"
                    >
                      <div className="mb-1 flex items-center justify-between text-xs font-black">
                        <span className="truncate">{pk.kelas}</span>
                        <span className="tabular">
                          {pk.sudah}/{pk.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--card)]">
                        <div
                          className="h-full bg-[var(--yellow)] transition-all"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </OsisPanel>
          )}
        </div>
      )}

      {activeTab === "bilik" && (
        <div className="space-y-4">
          {ev.mode_verifikasi === "terbuka" && (
            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] p-3 text-xs font-bold text-[var(--tone-amber-fg)]">
              Event ini sedang memakai mode <b>Terbuka</b>. Ubah mode ke <b>Bilik TPS</b> atau <b>Token DPT</b> di tab Edit agar token bilik bisa divalidasi.
            </div>
          )}

          <OsisPanel
            title="Buat Token Bilik Cepat (Walk-in)"
            subtitle="Untuk pemilih yang belum ada di DPT atau langsung nyoblos di tablet bilik TPS."
            icon={UserPlus}
            iconTone="yellow"
          >
            <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
              <div className="space-y-1">
                <Label htmlFor="walk-nama">Nama Pemilih (opsional)</Label>
                <Input
                  id="walk-nama"
                  placeholder="cth: Andi Pratama"
                  value={walkNama}
                  onChange={(e) => setWalkNama(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="walk-kelas">Kelas (opsional)</Label>
                <Input
                  id="walk-kelas"
                  placeholder="cth: XII TKJ 2"
                  value={walkKelas}
                  onChange={(e) => setWalkKelas(e.target.value)}
                />
              </div>
              <Button
                type="button"
                disabled={bilikMut.isPending || ev.mode_verifikasi === "terbuka"}
                onClick={() =>
                  bilikMut.mutate({ nama: walkNama, kelas: walkKelas })
                }
              >
                {bilikMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <QrCode className="h-4 w-4" />
                )}
                <span>Buka Bilik</span>
              </Button>
            </div>
          </OsisPanel>

          <OsisPanel
            title="Cari DPT & Buka Bilik"
            subtitle="Verifikasi kehadiran pemilih lalu tampilkan QR/token sekali pakai."
            icon={KeyRound}
            iconTone="green"
          >
            <Input
              className="mb-3"
              placeholder="Cari nama, kelas, NIS, atau token..."
              value={searchDpt}
              onChange={(e) => setSearchDpt(e.target.value)}
            />
            {pemilihQuery.isLoading ? (
              <div className="flex items-center justify-center py-8 text-sm font-bold text-[var(--gray)]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Memuat DPT...
              </div>
            ) : filteredDpt.length === 0 ? (
              <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-6 text-center text-xs font-bold text-[var(--gray)]">
                Tidak ada pemilih DPT ditemukan. Tambahkan dulu di tab DPT & Token atau gunakan Token Bilik Cepat di atas.
              </div>
            ) : (
              <div className="divide-y divide-[var(--line)]">
                {filteredDpt.slice(0, 120).map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-black text-[var(--ink)]">
                        {row.nama || (
                          <span className="italic text-[var(--gray)]">
                            Token {row.token}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-[var(--gray)]">
                        {row.kelas || "Tanpa kelas"}
                        {row.nis ? ` · NIS ${row.nis}` : ""} ·{" "}
                        <span className="font-mono">{row.token}</span>
                      </div>
                    </div>
                    {row.sudah_memilih ? (
                      <Badge className="bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]">
                        Sudah Memilih
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={
                          bilikMut.isPending || ev.mode_verifikasi === "terbuka"
                        }
                        onClick={() => bilikMut.mutate({ pemilihId: row.id })}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Buka Bilik</span>
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </OsisPanel>
        </div>
      )}

      {/* Dialog Sesi Bilik Aktif */}
      <OsisDetailDialog
        open={Boolean(activeBilik)}
        onOpenChange={(o) => {
          if (!o) setActiveBilik(null);
        }}
        title="Sesi Bilik Siap Dipakai"
        subtitle={
          activeBilik
            ? [activeBilik.nama, activeBilik.kelas].filter(Boolean).join(" · ") ||
              "Pemilih Bilik TPS"
            : ""
        }
        icon={QrCode}
        iconTone="yellow"
        size="sm"
        footer={
          activeBilik ? (
            <Button asChild size="sm">
              <a
                href={buildBilikUrl(ev.kode, activeBilik.token)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka Bilik di Perangkat Ini</span>
              </a>
            </Button>
          ) : undefined
        }
      >
        {activeBilik && (
          <div className="flex flex-col items-center gap-3 text-center">
            {bilikQr ? (
              <div className="rounded-[14px] border-[2.5px] border-[var(--bd)] bg-white p-2.5 shadow-[3px_3px_0_var(--sh)]">
                <img
                  src={bilikQr}
                  alt="QR Bilik TPS"
                  className="h-48 w-48 object-contain"
                />
              </div>
            ) : (
              <div className="flex h-48 w-48 items-center justify-center rounded-[14px] border-2 border-dashed border-[var(--line)] text-xs font-bold text-[var(--gray)]">
                Memuat QR...
              </div>
            )}
            <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-soft)] px-4 py-2 font-mono text-2xl font-black tracking-[0.18em]">
              {activeBilik.token}
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              Minta pemilih scan QR dengan HP mereka, atau klik tombol di bawah untuk membuka bilik suara langsung di perangkat ini.
            </p>
          </div>
        )}
      </OsisDetailDialog>

      <ConfirmDialog
        open={Boolean(statusConfirm)}
        onOpenChange={(o) => {
          if (!o) setStatusConfirm(null);
        }}
        title={
          statusConfirm
            ? `Ubah status ke "${PEMILIHAN_STATUS_META[statusConfirm].label}"?`
            : ""
        }
        description={
          statusConfirm === "diumumkan"
            ? "Hasil perolehan suara akan langsung terbuka di halaman publik /pilih/" +
              ev.kode +
              "/hasil."
            : statusConfirm === "aktif"
              ? "Pemilih dapat mulai mengakses bilik suara sesuai jadwal yang diatur."
              : statusConfirm === "ditutup"
                ? "Pemungutan suara akan dihentikan sehingga pemilih baru tidak bisa mengirim suara."
                : "Event akan disembunyikan kembali dari halaman publik."
        }
        variant={statusConfirm === "diumumkan" ? "yellow" : "default"}
        loading={statusMut.isPending}
        onConfirm={() => {
          if (statusConfirm) statusMut.mutate(statusConfirm);
        }}
      />
    </div>
  );
}
