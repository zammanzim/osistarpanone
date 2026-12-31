import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Power,
  RotateCcw,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  aksiPemilihanPemilih,
  fetchPemilihanPemilihList,
  tambahPemilihanPemilih,
  translatePemilihanError,
  type PemilihanMode,
  type PemilihanPemilihRow,
} from "@/api/pemilihan";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import {
  exportPemilihCsv,
  fmtDateTimeShort,
  parseDptText,
} from "@/components/pemilihan/pemilihan-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface PemilihanDptTabProps {
  userId: number;
  pemilihanId: number;
  eventKode: string;
  mode: PemilihanMode;
}

export function PemilihanDptTab({
  userId,
  pemilihanId,
  eventKode,
  mode,
}: PemilihanDptTabProps) {
  const queryClient = useQueryClient();
  const [pasteText, setPasteText] = React.useState("");
  const [kelasDefault, setKelasDefault] = React.useState("");
  const [genCount, setGenCount] = React.useState(50);
  const [genKelas, setGenKelas] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "belum" | "sudah" | "nonaktif"
  >("all");
  const [confirmTarget, setConfirmTarget] = React.useState<{
    row: PemilihanPemilihRow;
    aksi: "reset_pilih" | "hapus";
  } | null>(null);

  const listQuery = useQuery({
    queryKey: ["pemilihan-pemilih", pemilihanId],
    queryFn: () => fetchPemilihanPemilihList(userId, pemilihanId),
    enabled: Boolean(userId && pemilihanId),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["pemilihan-pemilih", pemilihanId],
    });
    void queryClient.invalidateQueries({ queryKey: ["pemilihan-list"] });
    void queryClient.invalidateQueries({ queryKey: ["pemilihan-rekap", pemilihanId] });
  };

  const addDptMut = useMutation({
    mutationFn: () => {
      const items = parseDptText(pasteText, kelasDefault);
      if (items.length === 0) {
        throw new Error("Tidak ada baris valid. Contoh: Budi Santoso, XI TKJ 1, 12345");
      }
      return tambahPemilihanPemilih(userId, pemilihanId, {
        items,
        kelasDefault,
      });
    },
    onSuccess: (res) => {
      toast.success(`${res.added} pemilih DPT & token berhasil ditambahkan.`);
      setPasteText("");
      invalidate();
    },
    onError: (err) => toast.error(translatePemilihanError(err)),
  });

  const genMut = useMutation({
    mutationFn: () =>
      tambahPemilihanPemilih(userId, pemilihanId, {
        generateCount: Math.max(1, Math.min(1000, Number(genCount) || 1)),
        kelasDefault: genKelas,
      }),
    onSuccess: (res) => {
      toast.success(`${res.added} token acak berhasil dibuat.`);
      invalidate();
    },
    onError: (err) => toast.error(translatePemilihanError(err)),
  });

  const aksiMut = useMutation({
    mutationFn: (vars: {
      id: number;
      aksi: "aktifkan" | "nonaktifkan" | "reset_pilih" | "hapus";
    }) => aksiPemilihanPemilih(userId, pemilihanId, vars.id, vars.aksi),
    onSuccess: (_res, vars) => {
      const msg: Record<string, string> = {
        aktifkan: "Token diaktifkan kembali.",
        nonaktifkan: "Token dinonaktifkan.",
        reset_pilih: "Hak pilih direset. Pemilih bisa memilih ulang.",
        hapus: "Pemilih / token dihapus.",
      };
      toast.success(msg[vars.aksi] || "Berhasil.");
      setConfirmTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(translatePemilihanError(err)),
  });

  const pemilihRows = listQuery.data?.pemilih ?? [];
  const terbukaLogs = listQuery.data?.terbuka_log ?? [];

  const stats = React.useMemo(() => {
    const aktif = pemilihRows.filter((r) => r.aktif).length;
    const sudah = pemilihRows.filter((r) => r.sudah_memilih).length;
    return { total: pemilihRows.length, aktif, sudah, belum: Math.max(0, aktif - sudah) };
  }, [pemilihRows]);

  const filtered = React.useMemo(() => {
    const kw = search.trim().toLowerCase();
    return pemilihRows.filter((r) => {
      if (statusFilter === "belum" && (r.sudah_memilih || !r.aktif)) return false;
      if (statusFilter === "sudah" && !r.sudah_memilih) return false;
      if (statusFilter === "nonaktif" && r.aktif) return false;
      if (!kw) return true;
      return (
        r.nama.toLowerCase().includes(kw) ||
        r.kelas.toLowerCase().includes(kw) ||
        r.nis.toLowerCase().includes(kw) ||
        r.token.toLowerCase().includes(kw)
      );
    });
  }, [pemilihRows, search, statusFilter]);

  async function copyToken(token: string) {
    try {
      await navigator.clipboard.writeText(token);
      toast.success(`Token ${token} disalin!`);
    } catch {
      toast.error("Gagal menyalin token.");
    }
  }

  return (
    <div className="space-y-4">
      {mode === "terbuka" && (
        <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] p-4 text-xs font-bold text-[var(--tone-amber-fg)]">
          Mode verifikasi event ini adalah <b>Terbuka (Nama + Kelas + Perangkat)</b>, sehingga tidak memakai token. Di bawah ini log perangkat yang sudah memilih.
        </div>
      )}

      {mode !== "terbuka" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <OsisStatCard label="Total Token" value={stats.total} icon={Users} tone="blue" />
            <OsisStatCard label="Aktif" value={stats.aktif} icon={KeyRound} tone="yellow" />
            <OsisStatCard
              label="Sudah Memilih"
              value={stats.sudah}
              icon={CheckCircle2}
              tone="green"
              surface="mint"
            />
            <OsisStatCard
              label="Belum Memilih"
              value={stats.belum}
              icon={Power}
              tone="red"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <OsisPanel
              title="Import Daftar Pemilih (DPT)"
              subtitle="Paste dari Excel/Sheets/CSV: Nama, Kelas, NIS"
              icon={Upload}
              iconTone="yellow"
            >
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="dpt-kelas-def">Kelas Default (opsional)</Label>
                  <Input
                    id="dpt-kelas-def"
                    placeholder="cth: XI TKJ 1"
                    value={kelasDefault}
                    onChange={(e) => setKelasDefault(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dpt-paste">Daftar Siswa (1 baris per siswa)</Label>
                  <Textarea
                    id="dpt-paste"
                    rows={5}
                    placeholder={"Budi Santoso, XI TKJ 1, 2026001\nSiti Rahma, XI TKJ 1, 2026002"}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  onClick={() => addDptMut.mutate()}
                  disabled={addDptMut.isPending || !pasteText.trim()}
                >
                  {addDptMut.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>Import DPT & Buat Token</span>
                </Button>
              </div>
            </OsisPanel>

            <OsisPanel
              title="Generate Token Massal"
              subtitle="Buat kupon token anonim tanpa input nama satu per satu"
              icon={KeyRound}
              iconTone="blue"
            >
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="gen-count">Jumlah Token (maks 1000)</Label>
                    <Input
                      id="gen-count"
                      type="number"
                      min={1}
                      max={1000}
                      value={genCount}
                      onChange={(e) => setGenCount(Number(e.target.value) || 1)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="gen-kelas">Label / Kelas (opsional)</Label>
                    <Input
                      id="gen-kelas"
                      placeholder="cth: X RPL 2"
                      value={genKelas}
                      onChange={(e) => setGenKelas(e.target.value)}
                    />
                  </div>
                </div>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Token yang dihasilkan bebas huruf/angka ambigu (O/0/I/1) dan bisa langsung diexport CSV untuk dibagikan ke kelas.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => genMut.mutate()}
                  disabled={genMut.isPending}
                >
                  {genMut.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>Generate {Math.max(1, Math.min(1000, genCount || 1))} Token</span>
                </Button>
              </div>
            </OsisPanel>
          </div>

          <OsisPanel
            title={`Daftar DPT & Token (${filtered.length})`}
            icon={Users}
            iconTone="ink"
            action={
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pemilihRows.length === 0}
                onClick={() => exportPemilihCsv(eventKode, pemilihRows)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </Button>
            }
          >
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                placeholder="Cari nama, kelas, NIS, atau token..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1"
              />
              <div className="sm:w-44">
                <OsisDropdown
                  value={statusFilter}
                  onChange={(v) =>
                    setStatusFilter(v as "all" | "belum" | "sudah" | "nonaktif")
                  }
                  options={[
                    { value: "all", label: "Semua Status" },
                    { value: "belum", label: "Belum Memilih" },
                    { value: "sudah", label: "Sudah Memilih" },
                    { value: "nonaktif", label: "Nonaktif" },
                  ]}
                />
              </div>
            </div>

            {listQuery.isLoading ? (
              <div className="flex items-center justify-center py-8 text-sm font-bold text-[var(--gray)]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Memuat daftar pemilih...
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] p-6 text-center text-sm font-bold text-[var(--gray)]">
                Belum ada data pemilih / token yang sesuai.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b-2 border-[var(--bd)] text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                      <th className="py-2 pr-3">Token</th>
                      <th className="py-2 pr-3">Nama / Sumber</th>
                      <th className="py-2 pr-3">Kelas</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {filtered.slice(0, 300).map((row) => (
                      <tr key={row.id} className="align-middle">
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            onClick={() => copyToken(row.token)}
                            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--bd)] bg-[var(--paper-soft)] px-2 py-1 font-mono font-black tracking-wider hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                            title="Salin token"
                          >
                            {row.token}
                            <Copy className="h-3 w-3" />
                          </button>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-extrabold text-[var(--ink)]">
                            {row.nama || (
                              <span className="italic text-[var(--gray)]">
                                Token {row.sumber}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-[var(--gray)]">
                            {row.nis ? `NIS: ${row.nis} · ` : ""}
                            {row.sumber.toUpperCase()}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-bold">
                          {row.kelas || "—"}
                        </td>
                        <td className="py-2.5 pr-3">
                          {row.sudah_memilih ? (
                            <Badge className="bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]">
                              Sudah Memilih
                            </Badge>
                          ) : row.aktif ? (
                            <Badge className="bg-[var(--paper-soft)] text-[var(--ink)]">
                              Siap Pakai
                            </Badge>
                          ) : (
                            <Badge className="bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]">
                              Nonaktif
                            </Badge>
                          )}
                          {row.memilih_at && (
                            <div className="mt-0.5 text-[10.5px] font-semibold text-[var(--gray)]">
                              {fmtDateTimeShort(row.memilih_at)}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              title={row.aktif ? "Nonaktifkan" : "Aktifkan"}
                              disabled={aksiMut.isPending}
                              onClick={() =>
                                aksiMut.mutate({
                                  id: row.id,
                                  aksi: row.aktif ? "nonaktifkan" : "aktifkan",
                                })
                              }
                            >
                              <Power className="h-3.5 w-3.5" />
                            </Button>
                            {row.sudah_memilih && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                title="Reset hak pilih"
                                onClick={() =>
                                  setConfirmTarget({ row, aksi: "reset_pilih" })
                                }
                              >
                                <RotateCcw className="h-3.5 w-3.5 text-[var(--tone-amber-fg)]" />
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              title="Hapus token"
                              onClick={() =>
                                setConfirmTarget({ row, aksi: "hapus" })
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filtered.length > 300 && (
                  <p className="mt-2 text-center text-[11px] font-bold text-[var(--gray)]">
                    Menampilkan 300 dari {filtered.length} baris. Gunakan pencarian untuk menyaring lebih spesifik.
                  </p>
                )}
              </div>
            )}
          </OsisPanel>
        </>
      )}

      {mode === "terbuka" && (
        <OsisPanel
          title={`Log Partisipasi Terbuka (${terbukaLogs.length})`}
          subtitle="Identitas dipisahkan dari kotak suara agar pilihan tetap anonim."
          icon={Users}
          iconTone="green"
        >
          {terbukaLogs.length === 0 ? (
            <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] p-6 text-center text-sm font-bold text-[var(--gray)]">
              Belum ada suara masuk pada mode terbuka.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[var(--bd)] text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                    <th className="py-2 pr-3">Nama</th>
                    <th className="py-2 pr-3">Kelas</th>
                    <th className="py-2 pr-3">Resi</th>
                    <th className="py-2 text-right">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {terbukaLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-3 font-extrabold">{l.nama}</td>
                      <td className="py-2 pr-3 font-bold">{l.kelas || "—"}</td>
                      <td className="py-2 pr-3 font-mono font-bold">{l.resi_kode}</td>
                      <td className="py-2 text-right text-[var(--gray)]">
                        {fmtDateTimeShort(l.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </OsisPanel>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(o) => {
          if (!o) setConfirmTarget(null);
        }}
        title={
          confirmTarget?.aksi === "reset_pilih"
            ? "Reset Hak Pilih?"
            : "Hapus Pemilih / Token?"
        }
        description={
          confirmTarget?.aksi === "reset_pilih"
            ? `Token ${confirmTarget.row.token} akan dibuka ulang sehingga pemilih bisa masuk bilik lagi. Catatan: demi menjaga asas LUBER JURDIL, suara anonim sebelumnya tidak tertaut & tidak otomatis terhapus.`
            : `Token ${confirmTarget?.row.token || ""} akan dihapus permanen.`
        }
        confirmLabel={confirmTarget?.aksi === "reset_pilih" ? "Ya, Reset" : "Ya, Hapus"}
        variant={confirmTarget?.aksi === "reset_pilih" ? "yellow" : "destructive"}
        loading={aksiMut.isPending}
        onConfirm={() => {
          if (!confirmTarget) return;
          aksiMut.mutate({ id: confirmTarget.row.id, aksi: confirmTarget.aksi });
        }}
      />
    </div>
  );
}
