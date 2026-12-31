import * as React from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Database,
  Edit3,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  Users,
  Vote,
} from "lucide-react";
import { toast } from "sonner";
import {
  deletePemilihan,
  fetchPemilihanDetail,
  fetchPemilihanList,
  isMissingPemilihanSchemaError,
  savePemilihan,
  translatePemilihanError,
  type PemilihanSavePayload,
  type PemilihanStatus,
  type PemilihanSummary,
} from "@/api/pemilihan";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisHero,
  OsisPanel,
  OsisStatCard,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { OsisSheet } from "@/components/osis/OsisSheet";
import {
  PemilihanEditorView,
  type PemilihanEditorTab,
} from "@/components/pemilihan/PemilihanEditorView";
import {
  PemilihanMonitorView,
  type PemilihanMonitorTab,
} from "@/components/pemilihan/PemilihanMonitorView";
import { PemilihanShareDialog } from "@/components/pemilihan/PemilihanShareDialog";
import {
  fmtDateTimeShort,
  PEMILIHAN_MODE_META,
  PEMILIHAN_PRESETS,
  PEMILIHAN_STATUS_META,
  type PemilihanPreset,
} from "@/components/pemilihan/pemilihan-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { NotFoundPage } from "./NotFoundPage";

function parseEditorTab(raw?: string): PemilihanEditorTab {
  if (raw === "posisi" || raw === "dpt") return raw;
  return "info";
}

function parseMonitorTab(raw?: string): PemilihanMonitorTab {
  if (raw === "bilik") return raw;
  return "rekap";
}

export function PemilihanPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ id?: string; tab?: string }>();
  const queryClient = useQueryClient();
  const { user, angkatanAktif, isLintasAngkatan, bisa } = useAuth();

  const userId = user?.id || 0;
  const canManage = bisa("pemilihan") || bisa("polling");

  const isEditRoute = location.pathname.startsWith("/pemilihan/edit/");
  const isMonitorRoute = location.pathname.startsWith("/pemilihan/monitor/");
  const routeId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const invalidId = (isEditRoute || isMonitorRoute) && !routeId;

  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"" | PemilihanStatus>("");
  const [presetSheetOpen, setPresetSheetOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<PemilihanSummary | null>(
    null,
  );
  const [shareTarget, setShareTarget] = React.useState<Pick<
    PemilihanSummary,
    "id" | "kode" | "judul" | "status" | "boleh_lihat_hasil"
  > | null>(null);

  const listQuery = useQuery({
    queryKey: ["pemilihan-list", userId, isLintasAngkatan ? angkatanAktif : "own"],
    queryFn: () =>
      fetchPemilihanList(userId, isLintasAngkatan ? angkatanAktif : null),
    enabled: Boolean(userId && canManage),
  });

  const detailQuery = useQuery({
    queryKey: ["pemilihan-detail", routeId],
    queryFn: () => fetchPemilihanDetail(userId, routeId!),
    enabled: Boolean(userId && canManage && isEditRoute && routeId),
  });

  const createMut = useMutation({
    mutationFn: (preset: PemilihanPreset) =>
      savePemilihan(
        userId,
        null,
        preset.payload,
        angkatanAktif ?? null,
      ),
    onSuccess: (created) => {
      toast.success("Pemilihan baru dibuat!");
      setPresetSheetOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["pemilihan-list"] });
      queryClient.setQueryData(
        ["pemilihan-detail", created.event.id],
        created,
      );
      navigate(`/pemilihan/edit/${created.event.id}/posisi`);
    },
    onError: (err) => toast.error(translatePemilihanError(err)),
  });

  const saveMut = useMutation({
    mutationFn: (payload: PemilihanSavePayload) =>
      savePemilihan(userId, routeId!, payload, angkatanAktif ?? null),
    onSuccess: (updated) => {
      toast.success("Perubahan pemilihan berhasil disimpan.");
      queryClient.setQueryData(
        ["pemilihan-detail", updated.event.id],
        updated,
      );
      void queryClient.invalidateQueries({ queryKey: ["pemilihan-list"] });
      void queryClient.invalidateQueries({
        queryKey: ["pemilihan-rekap", updated.event.id],
      });
    },
    onError: (err) => toast.error(translatePemilihanError(err)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => deletePemilihan(userId, id),
    onSuccess: () => {
      toast.success("Event pemilihan dihapus.");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["pemilihan-list"] });
    },
    onError: (err) => toast.error(translatePemilihanError(err)),
  });

  const filteredList = React.useMemo(() => {
    const rows = listQuery.data ?? [];
    const kw = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!kw) return true;
      return (
        r.judul.toLowerCase().includes(kw) ||
        r.kode.toLowerCase().includes(kw) ||
        r.deskripsi.toLowerCase().includes(kw)
      );
    });
  }, [listQuery.data, q, statusFilter]);

  const stats = React.useMemo(() => {
    const rows = listQuery.data ?? [];
    return {
      total: rows.length,
      aktif: rows.filter((r) => r.status === "aktif").length,
      diumumkan: rows.filter((r) => r.status === "diumumkan").length,
      suara: rows.reduce((sum, r) => sum + (r.suara_masuk_count || 0), 0),
    };
  }, [listQuery.data]);

  if (invalidId) return <NotFoundPage />;

  if (!canManage) {
    return (
      <div className="rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card p-8 text-center shadow-[4px_4px_0_var(--sh)]">
        <Vote className="mx-auto mb-3 h-10 w-10 text-[var(--red)]" />
        <h2 className="text-lg font-black">Akses Dibatasi</h2>
        <p className="mt-1 text-sm font-semibold text-[var(--gray)]">
          Kamu belum memiliki hak akses modul <b>Pemilihan</b>. Minta Super Admin mengaktifkannya di menu Akun &amp; Akses.
        </p>
      </div>
    );
  }

  if (listQuery.isError && isMissingPemilihanSchemaError(listQuery.error)) {
    return (
      <div className="space-y-4">
        <OsisHero
          icon={Vote}
          iconTone="yellow"
          kicker="Rekrutmen & E-Voting"
          title="Pemilihan OSIS"
          subtitle="Kelola pemilihan Ketua OSIS, Wakil Ketua OSIS, paslon, maupun multi-posisi secara fleksibel."
        />
        <OsisPanel
          title="Migrasi Database Diperlukan"
          icon={Database}
          iconTone="red"
        >
          <p className="text-sm font-semibold leading-relaxed text-[var(--ink)]">
            Tabel &amp; RPC modul Pemilihan belum terpasang di Supabase. Jalankan file migrasi berikut di <b>Supabase SQL Editor</b> terlebih dahulu:
          </p>
          <code className="mt-3 block rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-soft)] px-3 py-2 font-mono text-xs font-black">
            database/migrations/migrasi-pemilihan.sql
          </code>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => void listQuery.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Cek Ulang</span>
          </Button>
        </OsisPanel>
      </div>
    );
  }

  // Sub-view: Editor
  if (isEditRoute && routeId) {
    if (detailQuery.isLoading) {
      return (
        <div className="flex items-center justify-center rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card py-16 text-sm font-bold text-[var(--gray)]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Memuat editor pemilihan...
        </div>
      );
    }
    if (detailQuery.isError || !detailQuery.data) {
      return (
        <div className="rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card p-6 text-center">
          <div className="text-sm font-black text-[var(--red)]">
            {translatePemilihanError(detailQuery.error)}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => navigate("/pemilihan")}
          >
            Kembali ke Daftar
          </Button>
        </div>
      );
    }

    return (
      <>
        <PemilihanEditorView
          userId={userId}
          detail={detailQuery.data}
          activeTab={parseEditorTab(params.tab)}
          saving={saveMut.isPending}
          onTabChange={(t) =>
            navigate(t === "info" ? `/pemilihan/edit/${routeId}` : `/pemilihan/edit/${routeId}/${t}`, {
              replace: true,
            })
          }
          onBack={() => navigate("/pemilihan")}
          onOpenMonitor={() => navigate(`/pemilihan/monitor/${routeId}`)}
          onOpenShare={() => setShareTarget(detailQuery.data.event)}
          onSave={async (payload) => {
            await saveMut.mutateAsync(payload);
          }}
        />
        <PemilihanShareDialog
          event={shareTarget}
          onClose={() => setShareTarget(null)}
        />
      </>
    );
  }

  // Sub-view: Control Room & Monitor
  if (isMonitorRoute && routeId) {
    return (
      <>
        <PemilihanMonitorView
          userId={userId}
          pemilihanId={routeId}
          activeTab={parseMonitorTab(params.tab)}
          onTabChange={(t) =>
            navigate(
              t === "rekap"
                ? `/pemilihan/monitor/${routeId}`
                : `/pemilihan/monitor/${routeId}/${t}`,
              { replace: true },
            )
          }
          onBack={() => navigate("/pemilihan")}
          onOpenEdit={() => navigate(`/pemilihan/edit/${routeId}`)}
          onOpenShare={(info) => setShareTarget(info)}
        />
        <PemilihanShareDialog
          event={shareTarget}
          onClose={() => setShareTarget(null)}
        />
      </>
    );
  }

  // Main List View
  return (
    <div className="space-y-4 pb-20">
      <OsisHero
        icon={Vote}
        iconTone="yellow"
        kicker="Rekrutmen & E-Voting"
        title="Pemilihan OSIS"
        subtitle="Buat pemilihan Ketua OSIS, Wakil Ketua OSIS, paslon paket, maupun multi-posisi dengan Token DPT, Bilik TPS, atau Mode Terbuka."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <OsisStatCard
          label="Total Event"
          value={stats.total}
          icon={Vote}
          tone="blue"
        />
        <OsisStatCard
          label="Sedang Dibuka"
          value={stats.aktif}
          icon={Layers}
          tone="green"
          surface="mint"
        />
        <OsisStatCard
          label="Diumumkan"
          value={stats.diumumkan}
          icon={BarChart3}
          tone="purple"
        />
        <OsisStatCard
          label="Total Suara"
          value={stats.suara}
          icon={Users}
          tone="yellow"
          surface="yellow"
        />
      </div>

      <div className="flex items-center justify-end">
        <OsisSearchBar
          value={q}
          onChange={setQ}
          placeholder="Cari pemilihan atau kode..."
          activeFilterCount={statusFilter ? 1 : 0}
          showReset={Boolean(statusFilter)}
          onReset={() => setStatusFilter("")}
        >
          <OsisDropdown
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as "" | PemilihanStatus)}
            options={[
              { value: "", label: "Semua Status" },
              { value: "draft", label: "Draft" },
              { value: "aktif", label: "Dibuka" },
              { value: "ditutup", label: "Ditutup" },
              { value: "diumumkan", label: "Diumumkan" },
            ]}
          />
        </OsisSearchBar>
      </div>

      {listQuery.isLoading ? (
        <div className="flex items-center justify-center rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card py-12 text-sm font-bold text-[var(--gray)]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Memuat daftar pemilihan...
        </div>
      ) : filteredList.length === 0 ? (
        <div className="rounded-[20px] border-[3px] border-dashed border-[var(--line)] osis-glass-card p-10 text-center">
          <Vote className="mx-auto mb-3 h-10 w-10 text-[var(--gray)]" />
          <div className="text-base font-black text-[var(--ink)]">
            Belum ada event pemilihan
          </div>
          <p className="mx-auto mt-1 max-w-md text-xs font-semibold text-[var(--gray)]">
            Pilih template cepat seperti Ketua OSIS saja, Waketos saja, Ketos &amp; Waketos terpisah, paslon, atau custom bebas.
          </p>
          <Button
            type="button"
            className="mt-4"
            onClick={() => setPresetSheetOpen(true)}
          >
            <Plus className="h-4 w-4" />
            <span>Buat Pemilihan</span>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredList.map((ev) => {
            const st = PEMILIHAN_STATUS_META[ev.status];
            return (
              <div
                key={ev.id}
                className="flex flex-col justify-between gap-3 rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card p-4 shadow-[4px_4px_0_var(--sh)]"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className={cn("border", st.className)}>
                        {st.label}
                      </Badge>
                      <Badge className="font-mono text-[10.5px]">
                        {ev.kode}
                      </Badge>
                    </div>
                    <span className="text-[11px] font-extrabold text-[var(--gray)]">
                      {PEMILIHAN_MODE_META[ev.mode_verifikasi].short}
                    </span>
                  </div>
                  <h3 className="text-base font-black leading-snug text-[var(--ink)]">
                    {ev.judul}
                  </h3>
                  {ev.deskripsi && (
                    <p className="line-clamp-2 text-xs font-semibold text-[var(--gray)]">
                      {ev.deskripsi}
                    </p>
                  )}
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper-soft)] p-2">
                      <div className="tabular text-sm font-black">
                        {ev.posisi_count ?? 0}
                      </div>
                      <div className="text-[10px] font-bold uppercase text-[var(--gray)]">
                        Posisi
                      </div>
                    </div>
                    <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper-soft)] p-2">
                      <div className="tabular text-sm font-black">
                        {ev.kandidat_count ?? 0}
                      </div>
                      <div className="text-[10px] font-bold uppercase text-[var(--gray)]">
                        Kandidat
                      </div>
                    </div>
                    <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper-soft)] p-2">
                      <div className="tabular text-sm font-black">
                        {ev.suara_masuk_count ?? 0}
                      </div>
                      <div className="text-[10px] font-bold uppercase text-[var(--gray)]">
                        Suara
                      </div>
                    </div>
                  </div>
                  {(ev.buka_at || ev.tutup_at) && (
                    <div className="text-[11px] font-bold text-[var(--gray)]">
                      Jadwal: {fmtDateTimeShort(ev.buka_at)} —{" "}
                      {fmtDateTimeShort(ev.tutup_at)}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-[var(--line)] pt-3">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => navigate(`/pemilihan/monitor/${ev.id}`)}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>Control Room</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/pemilihan/edit/${ev.id}`)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShareTarget(ev)}
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Link</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="ml-auto"
                    onClick={() => setDeleteTarget(ev)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <OsisFab
        actions={[
          {
            id: "create-pemilihan",
            label: "Buat Pemilihan",
            icon: Plus,
            primary: true,
            onClick: () => setPresetSheetOpen(true),
          },
        ]}
      />

      {/* Sheet Pilihan Preset */}
      <OsisSheet
        open={presetSheetOpen}
        onOpenChange={setPresetSheetOpen}
        title="Pilih Bentuk Pemilihan"
        subtitle="Semua pengaturan tetap bisa diubah bebas setelah dibuat."
        icon={Vote}
        iconTone="yellow"
        size="wide"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {PEMILIHAN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={createMut.isPending}
              onClick={() => createMut.mutate(preset)}
              className="flex flex-col items-start gap-1.5 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--card)] p-4 text-left shadow-[3px_3px_0_var(--sh)] transition-transform hover:-translate-y-0.5 hover:bg-[var(--yellow)]/15 disabled:opacity-60"
            >
              <Badge className="bg-[var(--yellow)] text-[var(--on-yellow)] border border-[var(--bd)]">
                {preset.badge}
              </Badge>
              <div className="text-sm font-black text-[var(--ink)]">
                {preset.label}
              </div>
              <div className="text-xs font-semibold text-[var(--gray)]">
                {preset.desc}
              </div>
            </button>
          ))}
        </div>
      </OsisSheet>

      <PemilihanShareDialog
        event={shareTarget}
        onClose={() => setShareTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        title="Hapus Event Pemilihan?"
        description={`"${deleteTarget?.judul || ""}" beserta seluruh kandidat, DPT/token, dan suara akan dihapus permanen.`}
        confirmLabel="Ya, Hapus"
        variant="destructive"
        loading={deleteMut.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMut.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
