import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FilePenLine,
  Hourglass,
  Layers,
  MailOpen,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Pencil,
  Shield,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type {
  OsisSeniorItem,
  PengurusKakakAsuh,
  WawancaraCalon,
  WawancaraPetugas,
  WawancaraSesi,
  WawancaraTemplates,
} from "@/api/wawancara";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import {
  OsisPanel,
  OsisStatCard,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import {
  buildPublicHasilUrl,
  buildWaKakasuhHref,
  cariPengurusKakakAsuh,
  exportWawancaraHasilCsv,
  fmtTanggalPanjang,
  fmtWaktuSingkat,
  HASIL_STATUS_META,
  inisialNama,
  normTeks,
  parseKakasuhList,
  renderTemplateLines,
  SESI_STATUS_META,
  slugNama,
} from "@/components/wawancara/wawancara-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";

type HasilFilterVal = "" | "lolos" | "tidak_lolos" | "belum" | "diumumkan";

interface WawancaraHasilTabProps {
  canManage: boolean;
  calon: WawancaraCalon[];
  sesiByCalon: Map<number, WawancaraSesi>;
  petugas: WawancaraPetugas[];
  senior: OsisSeniorItem[];
  pengurusAktif: PengurusKakakAsuh[];
  pengurusSemua: PengurusKakakAsuh[];
  templates: WawancaraTemplates;
  selectedCalon: WawancaraCalon | null;
  mobileTab: OsisMobileTab;
  onMobileTabChange: (t: OsisMobileTab) => void;
  onSelectCalon: (calon: WawancaraCalon | null) => void;
  onEditHasil: (calon: WawancaraCalon) => void;
  onOpenTemplate: () => void;
  onOpenSesi: (calon: WawancaraCalon) => void;
  onBulkPublish: (publish: boolean) => Promise<void>;
  onJumpToCalonTab: () => void;
}

export function WawancaraHasilTab({
  canManage,
  calon,
  sesiByCalon,
  petugas,
  senior,
  pengurusAktif,
  pengurusSemua,
  templates,
  selectedCalon,
  mobileTab,
  onMobileTabChange,
  onSelectCalon,
  onEditHasil,
  onOpenTemplate,
  onOpenSesi,
  onBulkPublish,
  onJumpToCalonTab,
}: WawancaraHasilTabProps) {
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState<HasilFilterVal>("");
  const [spoilerMode, setSpoilerMode] = React.useState(false);
  const [bulkAction, setBulkAction] = React.useState<"publish" | "unpublish" | null>(
    null,
  );
  const [bulkBusy, setBulkBusy] = React.useState(false);

  const stats = React.useMemo(() => {
    let lolos = 0;
    let tidakLolos = 0;
    let diumumkan = 0;
    let siapUmumkan = 0;
    for (const c of calon) {
      if (c.hasil === "lolos") lolos++;
      else if (c.hasil === "tidak_lolos") tidakLolos++;
      if (c.hasil_diumumkan) diumumkan++;
      if (c.hasil && !c.hasil_diumumkan) siapUmumkan++;
    }
    const belum = Math.max(0, calon.length - lolos - tidakLolos);
    return {
      total: calon.length,
      lolos,
      tidakLolos,
      diumumkan,
      belum,
      siapUmumkan,
    };
  }, [calon]);

  const filtered = React.useMemo(() => {
    const nq = normTeks(q);
    return calon
      .filter((c) => {
        if (nq) {
          const hay = normTeks(`${c.nama} ${c.kelas}`);
          if (!hay.includes(nq)) return false;
        }
        if (filter === "diumumkan") return c.hasil_diumumkan;
        if (filter === "belum") return !c.hasil;
        if (filter === "lolos" || filter === "tidak_lolos") {
          return c.hasil === filter;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.display_order !== b.display_order) return a.display_order - b.display_order;
        return a.nama.localeCompare(b.nama);
      });
  }, [calon, q, filter]);

  async function copyPublicLink(c: WawancaraCalon) {
    const url = buildPublicHasilUrl(c);
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`Link publik hasil ${c.nama} disalin!`);
    } catch {
      toast.info(url);
    }
  }

  // ================= DETAIL VIEW SURAT KETERANGAN =================
  if (selectedCalon) {
    const c = calon.find((x) => x.id === selectedCalon.id) || selectedCalon;
    const sesi = sesiByCalon.get(c.id);
    const lines = renderTemplateLines(c, templates);
    const kaList = parseKakasuhList(c.hasil_kakasuh);
    const publicPath = `/hasil/${encodeURIComponent(slugNama(c.nama) || `calon-${c.id}`)}`;
    const tgl = fmtTanggalPanjang(c.tanggal);

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelectCalon(null)}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Semua Hasil</span>
          </Button>

          <div className="flex flex-wrap items-center gap-1.5">
            {sesi && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenSesi(c)}
              >
                <MessagesSquare className="h-3.5 w-3.5" />
                <span>Buka Sesi</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copyPublicLink(c)}
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Salin Link Publik</span>
            </Button>
            {c.hasil_diumumkan && (
              <Button type="button" variant="outline" size="sm" asChild>
                <a href={publicPath} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka Publik</span>
                </a>
              </Button>
            )}
            {canManage && (
              <Button
                type="button"
                variant="yellow"
                size="sm"
                onClick={() => onEditHasil(c)}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Hasil</span>
              </Button>
            )}
          </div>
        </div>

        {/* Kartu Surat Keterangan Hasil */}
        <section
          className={cn(
            "overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]",
          )}
        >
          <div
            className={cn(
              "h-2.5 w-full",
              c.hasil === "lolos"
                ? "bg-[#16a34a]"
                : c.hasil === "tidak_lolos"
                  ? "bg-[var(--red)]"
                  : "bg-[var(--yellow)]",
            )}
          />

          {/* Identitas Calon */}
          <div className="flex flex-wrap items-center gap-3.5 border-b-2 border-[var(--line)] p-5">
            <div
              className={cn(
                "flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] text-base font-black shadow-[3px_3px_0_var(--sh)]",
                c.hasil === "lolos"
                  ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                  : c.hasil === "tidak_lolos"
                    ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                    : "bg-[var(--yellow)] text-[var(--on-yellow)]",
              )}
            >
              {inisialNama(c.nama)}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-black tracking-tight text-[var(--ink)] break-words">
                {c.nama}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--gray)]">
                <Badge variant="dark">{c.kelas || "Tanpa kelas"}</Badge>
                {tgl && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {tgl}
                  </span>
                )}
              </div>
            </div>
            <Badge variant={HASIL_STATUS_META[c.hasil].badge} className="text-xs px-3 py-1">
              {HASIL_STATUS_META[c.hasil].label}
            </Badge>
          </div>

          {/* Kop Surat */}
          <div className="flex items-center gap-2 border-b-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-5 py-2.5 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
            <MailOpen className="h-3.5 w-3.5 text-[var(--red)]" />
            <span>
              Surat Keterangan Hasil Wawancara · OSIS SMK Taruna Harapan 1 Cipatat
            </span>
          </div>

          {/* Body Surat */}
          <div className="p-5 sm:p-6 space-y-3 text-sm font-semibold leading-relaxed text-[var(--ink)]">
            {lines.length === 0 ? (
              <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-6 text-center space-y-2">
                <Hourglass className="mx-auto h-7 w-7 text-[var(--gray)]" />
                <div className="text-sm font-black text-[var(--ink)]">
                  Hasil Belum Diputuskan
                </div>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Pesan surat keterangan otomatis akan muncul begitu status LANJUT / GAGAL diisi.
                </p>
                {canManage && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onEditHasil(c)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Putuskan Hasil Sekarang</span>
                  </Button>
                )}
              </div>
            ) : (
              lines.map((ln, idx) =>
                ln.kind === "stamp" ? (
                  <div key={idx} className="py-1">
                    <span
                      className={cn(
                        "inline-block rounded-[14px] border-[2.5px] border-[var(--bd)] px-5 py-1.5 text-lg font-black tracking-[0.14em] shadow-[3.5px_3.5px_0_var(--sh)]",
                        c.hasil === "lolos"
                          ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                          : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                      )}
                    >
                      {ln.text}
                    </span>
                  </div>
                ) : (
                  <p key={idx}>{ln.text}</p>
                ),
              )
            )}
          </div>

          {/* Panel Kakak Asuh (khusus LANJUT) */}
          {c.hasil === "lolos" && kaList.length > 0 && (
            <div className="border-t-2 border-[var(--line)] bg-[var(--paper)] p-5 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                <Users className="h-4 w-4 text-[#16a34a]" />
                <span>Kakak Asuh ({kaList.length})</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {kaList.map((nama) => {
                  const p = cariPengurusKakakAsuh(nama, pengurusAktif, pengurusSemua);
                  const href = buildWaKakasuhHref(c.nama, nama, p?.wa || "");
                  return (
                    <a
                      key={nama}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3 shadow-[3px_3px_0_var(--sh)] hover:-translate-y-0.5 transition-all"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-xs font-black text-[var(--on-yellow)]">
                        {inisialNama(nama)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-black text-[var(--ink)]">
                          {nama}
                        </div>
                        {p?.jabatan && (
                          <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                            {p.jabatan}
                          </div>
                        )}
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[#dcfce7] px-2.5 py-1 text-[11px] font-black text-[#166534]">
                        <MessageCircle className="h-3 w-3" />
                        Chat
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* Meta Footer */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t-2 border-[var(--line)] bg-[var(--paper-2)]/60 px-5 py-3 text-[11px] font-bold text-[var(--gray)]">
            <span className="inline-flex items-center gap-1">
              {c.hasil_diumumkan ? (
                <>
                  <Eye className="h-3.5 w-3.5 text-[#16a34a]" />
                  <b className="text-[var(--ink)]">Sudah diumumkan ke publik</b>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Belum diumumkan ke publik
                </>
              )}
            </span>
            {c.hasil_updated_at && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Diperbarui {fmtWaktuSingkat(c.hasil_updated_at)}
              </span>
            )}
            {sesi && (
              <span>
                Status sesi: <b className="text-[var(--ink)]">{SESI_STATUS_META[sesi.status].label}</b>
              </span>
            )}
          </div>
        </section>
      </div>
    );
  }

  // ================= DAFTAR HASIL =================
  const sidebar = (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label="Total Calon"
          value={stats.total}
          icon={Users}
          tone="ink"
          active={filter === ""}
          onClick={() => setFilter("")}
        />
        <OsisStatCard
          label="Lanjut"
          value={spoilerMode ? "••" : stats.lolos}
          icon={CheckCircle2}
          tone="green"
          surface={stats.lolos > 0 ? "mint" : "default"}
          active={filter === "lolos"}
          onClick={() => setFilter((f) => (f === "lolos" ? "" : "lolos"))}
        />
        <OsisStatCard
          label="Gagal"
          value={spoilerMode ? "••" : stats.tidakLolos}
          icon={XCircle}
          tone="red"
          active={filter === "tidak_lolos"}
          onClick={() =>
            setFilter((f) => (f === "tidak_lolos" ? "" : "tidak_lolos"))
          }
        />
        <OsisStatCard
          label="Diumumkan"
          value={stats.diumumkan}
          icon={Megaphone}
          tone="yellow"
          surface={stats.diumumkan > 0 ? "amber" : "default"}
          active={filter === "diumumkan"}
          onClick={() =>
            setFilter((f) => (f === "diumumkan" ? "" : "diumumkan"))
          }
        />
      </div>

      <OsisPanel title="Filter & Aksi Publikasi" icon={Layers} iconTone="yellow">
        <div className="space-y-1.5">
          {(
            [
              { val: "" as const, label: "Semua Calon", count: stats.total, icon: Layers },
              { val: "lolos" as const, label: "Lanjut", count: stats.lolos, icon: CheckCircle2 },
              { val: "tidak_lolos" as const, label: "Gagal", count: stats.tidakLolos, icon: XCircle },
              { val: "belum" as const, label: "Belum Diputuskan", count: stats.belum, icon: Hourglass },
              { val: "diumumkan" as const, label: "Sudah Diumumkan", count: stats.diumumkan, icon: Megaphone },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const active = filter === item.val;
            return (
              <button
                key={item.val || "all"}
                type="button"
                onClick={() => setFilter(item.val)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-xs font-black transition-all cursor-pointer",
                  active
                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-transparent text-[var(--ink)] hover:border-[var(--line)] hover:bg-[var(--paper-2)]",
                )}
              >
                <span className="flex items-center gap-2 truncate">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="tabular rounded-full border border-[var(--bd)]/30 bg-[var(--surface)]/80 px-2 py-0.5 text-[10px] font-black text-[var(--ink)]">
                  {spoilerMode && (item.val === "lolos" || item.val === "tidak_lolos")
                    ? "•"
                    : item.count}
                </span>
              </button>
            );
          })}

          {canManage && (
            <>
              <div className="my-2 border-t-2 border-dashed border-[var(--line)]" />
              <div className="space-y-1.5 pt-0.5">
                <Button
                  type="button"
                  variant="yellow"
                  size="sm"
                  className="w-full justify-start"
                  disabled={bulkBusy || stats.siapUmumkan === 0}
                  onClick={() => setBulkAction("publish")}
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>Umumkan Semua ({stats.siapUmumkan})</span>
                </Button>
                {stats.diumumkan > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start"
                    disabled={bulkBusy}
                    onClick={() => setBulkAction("unpublish")}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Tarik Semua Pengumuman</span>
                  </Button>
                )}
              </div>
            </>
          )}

          <div className="my-2 border-t-2 border-dashed border-[var(--line)]" />

          <a
            href="/hasil"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-black text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)] transition-all"
          >
            <span className="flex items-center gap-2">
              <ExternalLink className="h-3.5 w-3.5 text-[#16a34a]" />
              <span>Buka Halaman Publik (/hasil)</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--gray)]" />
          </a>

          <button
            type="button"
            onClick={onJumpToCalonTab}
            className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-black text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)] transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <MessagesSquare className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Buka Daftar Sesi</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--gray)]" />
          </button>
        </div>
      </OsisPanel>
    </div>
  );

  const main = (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant={spoilerMode ? "yellow" : "outline"}
            size="sm"
            onClick={() => setSpoilerMode((v) => !v)}
            title="Sembunyikan status LANJUT/GAGAL di daftar agar aman saat share screen"
          >
            {spoilerMode ? (
              <>
                <Shield className="h-3.5 w-3.5" />
                <span>Privasi Aktif</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>Mode Privasi</span>
              </>
            )}
          </Button>

          {canManage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenTemplate}
            >
              <FilePenLine className="h-3.5 w-3.5" />
              <span>Template Surat</span>
            </Button>
          )}

          {calon.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                exportWawancaraHasilCsv({
                  calon,
                  sesiByCalon,
                  petugas,
                  senior,
                });
                toast.success(`Export CSV berhasil (${calon.length} calon).`);
              }}
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </Button>
          )}
        </div>

        <OsisSearchBar
          value={q}
          onChange={setQ}
          placeholder="Cari nama / kelas calon..."
          filterTitle="Filter Hasil Wawancara"
          activeFilterCount={filter ? 1 : 0}
          showReset={Boolean(filter || q)}
          onReset={() => {
            setQ("");
            setFilter("");
          }}
        >
          <div className="space-y-1">
            <label className="text-xs font-black text-[var(--ink)]">Status Keputusan</label>
            <OsisDropdown
              value={filter}
              onChange={(v) => setFilter(v as HasilFilterVal)}
              searchable={false}
              options={[
                { value: "", label: "Semua hasil" },
                { value: "lolos", label: "Lanjut" },
                { value: "tidak_lolos", label: "Gagal" },
                { value: "belum", label: "Belum diputuskan" },
                { value: "diumumkan", label: "Sudah diumumkan" },
              ]}
            />
          </div>
        </OsisSearchBar>
      </div>

      {/* Grid Kartu Hasil */}
      {filtered.length === 0 ? (
        <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center text-xs font-bold text-[var(--gray)]">
          {calon.length === 0
            ? "Belum ada calon di daftar wawancara."
            : "Tidak ada calon yang cocok dengan pencarian / filter."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((c) => {
            const sesi = sesiByCalon.get(c.id);
            const tgl = fmtTanggalPanjang(c.tanggal);
            const kaList = parseKakasuhList(c.hasil_kakasuh);

            return (
              <article
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] text-xs font-black shadow-[2px_2px_0_var(--sh)]",
                          !spoilerMode && c.hasil === "lolos"
                            ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                            : !spoilerMode && c.hasil === "tidak_lolos"
                              ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                              : "bg-[var(--paper-2)] text-[var(--ink)]",
                        )}
                      >
                        {inisialNama(c.nama)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-black text-[var(--ink)]">
                          {c.nama}
                        </h3>
                        <p className="truncate text-xs font-bold text-[var(--gray)]">
                          {c.kelas || "Tanpa kelas"}
                          {tgl ? ` · ${tgl}` : ""}
                        </p>
                      </div>
                    </div>

                    {canManage && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => onEditHasil(c)}
                        title="Edit hasil & kakak asuh"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>

                  {/* Status Badges (hidden in spoiler mode) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {spoilerMode ? (
                      <Badge variant="secondary">
                        <EyeOff className="h-2.5 w-2.5" />
                        Status disembunyikan
                      </Badge>
                    ) : (
                      <Badge variant={HASIL_STATUS_META[c.hasil].badge}>
                        {HASIL_STATUS_META[c.hasil].label}
                      </Badge>
                    )}

                    {c.hasil && (
                      <Badge variant={c.hasil_diumumkan ? "yellow" : "secondary"}>
                        {c.hasil_diumumkan ? "Diumumkan" : "Private"}
                      </Badge>
                    )}

                    {!spoilerMode && c.hasil === "lolos" && kaList.length > 0 && (
                      <span className="text-[11px] font-bold text-[var(--gray)] truncate">
                        KA: {kaList.join(", ")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex flex-wrap items-center gap-1.5 border-t-2 border-dashed border-[var(--line)] pt-3">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onSelectCalon(c)}
                    className="flex-1"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Lihat Surat</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => void copyPublicLink(c)}
                    title="Salin link pengumuman publik"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  {sesi && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => onOpenSesi(c)}
                      title="Buka sesi wawancara"
                    >
                      <MessagesSquare className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(bulkAction)}
        onOpenChange={(o) => {
          if (!o) setBulkAction(null);
        }}
        title={
          bulkAction === "publish"
            ? "Umumkan Semua Hasil?"
            : "Tarik Semua Pengumuman Publik?"
        }
        description={
          bulkAction === "publish"
            ? `Sebanyak ${stats.siapUmumkan} calon yang sudah punya keputusan (LANJUT/GAGAL) akan langsung diumumkan ke halaman publik app.osistarpanone.my.id/hasil.`
            : `Sebanyak ${stats.diumumkan} pengumuman akan dikembalikan menjadi Private (tidak tampil di halaman publik).`
        }
        confirmLabel={bulkAction === "publish" ? "Umumkan Sekarang" : "Tarik Pengumuman"}
        variant={bulkAction === "unpublish" ? "destructive" : "default"}
        onConfirm={() => {
          const act = bulkAction;
          setBulkAction(null);
          if (!act) return;
          setBulkBusy(true);
          void onBulkPublish(act === "publish").finally(() => setBulkBusy(false));
        }}
      />
    </div>
  );

  return (
    <OsisWorkspace
      mainLabel="Hasil Calon"
      sideLabel="Statistik"
      mainBadge={filtered.length}
      tab={mobileTab}
      onTabChange={onMobileTabChange}
    >
      <aside className="osis-side">{sidebar}</aside>
      <div className="osis-main">{main}</div>
    </OsisWorkspace>
  );
}
