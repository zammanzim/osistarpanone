import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  FolderOpen,
  HardDrive,
  Layers,
  MapPin,
  Pencil,
  RotateCcw,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";
import {
  createDokumenWithFile,
  deleteDokumenAcara,
  deleteDokumenWithFile,
  fetchDokumenAcaraById,
  fetchDokumenAcaraList,
  fetchDokumenByAcara,
  updateDokumenAcara,
  updateDokumenWithFile,
  validasiFileDokumen,
  type DokumenAcaraFormPayload,
  type DokumenFormPayload,
  type DokumenRow,
} from "@/api/dokumen";
import { fetchSekbidList } from "@/api/kalender";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { OsisKvTile } from "@/components/osis/OsisKit";
import { OsisFab } from "@/components/osis/OsisFab";
import { BroadcastDetailSkeleton, CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  createEmptyAcaraForm,
  createEmptyDokumenForm,
  divisiOptionsFrom,
  fmtTanggal,
  fmtTanggalLengkap,
  formatBytes,
  kategoriLabel,
  kategoriOptionsFrom,
  tahunOptionsFrom,
} from "@/components/dokumen/dokumen-helpers";
import { useDokumenFileActions } from "@/hooks/useDokumenFileActions";
import { DokumenAcaraFormSheet } from "@/components/dokumen/DokumenAcaraFormSheet";
import { DokumenDocCard } from "@/components/dokumen/DokumenDocCard";
import { DokumenFormSheet } from "@/components/dokumen/DokumenFormSheet";

export function DokumenAcaraViewPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { id: rawId } = useParams<{ id?: string }>();
  const { user, angkatanAktif, isLintasAngkatan, bisa, butuh } = useAuth();

  const canManage = bisa("dokumen");
  const validId = Boolean(rawId && /^\d+$/.test(rawId));
  const acaraId = validId ? Number(rawId) : null;

  // State
  const [acaraSheetOpen, setAcaraSheetOpen] = React.useState(false);
  const [acaraForm, setAcaraForm] = React.useState<DokumenAcaraFormPayload>(
    () => createEmptyAcaraForm(),
  );
  const [docSheetOpen, setDocSheetOpen] = React.useState(false);
  const [editingDoc, setEditingDoc] = React.useState<DokumenRow | null>(null);
  const [docForm, setDocForm] = React.useState<DokumenFormPayload>(() =>
    createEmptyDokumenForm(),
  );
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [uploadPct, setUploadPct] = React.useState<number | null>(null);
  const [deleteAcaraOpen, setDeleteAcaraOpen] = React.useState(false);
  const [deleteDocTarget, setDeleteDocTarget] =
    React.useState<DokumenRow | null>(null);
  const { downloadingId, handleDownload, handleCopyLink } =
    useDokumenFileActions();

  // Queries
  const acaraQuery = useQuery({
    queryKey: ["dokumen-acara", "detail", acaraId],
    queryFn: () => fetchDokumenAcaraById(acaraId!),
    enabled: acaraId != null,
  });

  const acaraListQuery = useQuery({
    queryKey: ["dokumen-acara", angkatanAktif],
    queryFn: () => fetchDokumenAcaraList(angkatanAktif),
  });

  const docsQuery = useQuery({
    queryKey: ["dokumen", "acara", acaraId],
    queryFn: () => fetchDokumenByAcara(acaraId!),
    enabled: acaraId != null,
  });

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
    staleTime: 10 * 60_000,
  });

  const acara = acaraQuery.data ?? null;
  const docs = React.useMemo(() => {
    const list = docsQuery.data || [];
    // Urutkan dari upload terlama ke terbaru (paling atas = terlama).
    return [...list].sort((a, b) => {
      const ta = Date.parse(a.created_at) || 0;
      const tb = Date.parse(b.created_at) || 0;
      if (ta !== tb) return ta - tb;
      return a.id - b.id;
    });
  }, [docsQuery.data]);
  const acaraList = React.useMemo(
    () => acaraListQuery.data || [],
    [acaraListQuery.data],
  );

  const canManageAcara = React.useMemo(() => {
    if (!canManage || !acara) return false;
    if (isLintasAngkatan) return true;
    if (!acara.angkatan_id || !angkatanAktif) return true;
    return Number(acara.angkatan_id) === Number(angkatanAktif);
  }, [canManage, acara, isLintasAngkatan, angkatanAktif]);

  const canManageItem = React.useCallback(
    (item: DokumenRow | null | undefined) => {
      if (!canManage || !item) return false;
      if (isLintasAngkatan) return true;
      if (!item.angkatan_id || !angkatanAktif) return true;
      return Number(item.angkatan_id) === Number(angkatanAktif);
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  // Reset form edit acara saat data acara berubah
  React.useEffect(() => {
    if (acara && !acaraSheetOpen) {
      setAcaraForm({
        nama: acara.nama || "",
        deskripsi: acara.deskripsi || "",
        tanggal: acara.tanggal || "",
        lokasi: acara.lokasi || "",
        tahun: Number(acara.tahun) || new Date().getFullYear(),
        divisi: acara.divisi || "Umum",
      });
    }
  }, [acara, acaraSheetOpen]);

  const dokumenFiles = React.useMemo(
    () => (pendingFile ? [pendingFile] : []),
    [pendingFile],
  );

  const acaraDraft = useFormDraft<DokumenAcaraFormPayload>({
    draftKey:
      user && acaraId
        ? makeDraftKey(user.id, "dokumen-acara", `edit:${acaraId}`)
        : null,
    active: acaraSheetOpen,
    data: acaraForm,
    isDirty: (d) => {
      if (!acara) return false;
      return (
        d.nama !== acara.nama ||
        d.deskripsi !== acara.deskripsi ||
        d.tanggal !== (acara.tanggal || "") ||
        d.lokasi !== acara.lokasi ||
        Number(d.tahun) !== Number(acara.tahun) ||
        d.divisi !== (acara.divisi || "Umum")
      );
    },
    onRestoreData: (saved) => {
      if (saved && typeof saved === "object") {
        setAcaraForm({
          nama: String(saved.nama ?? ""),
          deskripsi: String(saved.deskripsi ?? ""),
          tanggal: String(saved.tanggal ?? ""),
          lokasi: String(saved.lokasi ?? ""),
          tahun: Number(saved.tahun) || new Date().getFullYear(),
          divisi: String(saved.divisi ?? "Umum"),
        });
      }
    },
  });

  const dokumenDraft = useFormDraft<DokumenFormPayload>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "dokumen",
          editingDoc
            ? `edit:${editingDoc.id}`
            : `create:acara:${acaraId ?? 0}`,
        )
      : null,
    active: docSheetOpen,
    data: docForm,
    files: dokumenFiles,
    isDirty: (d, fs) => {
      if (fs.length > 0) return true;
      if (editingDoc) {
        return (
          d.nama !== editingDoc.nama ||
          d.kategori !== kategoriLabel(editingDoc.kategori) ||
          Number(d.tahun) !== Number(editingDoc.tahun) ||
          d.divisi !== (editingDoc.divisi || "Umum") ||
          d.deskripsi !== editingDoc.deskripsi ||
          (d.acaraId ?? null) !== (editingDoc.acara_id ?? null)
        );
      }
      return Boolean(
        d.nama.trim() ||
          d.deskripsi.trim() ||
          (d.divisi && d.divisi !== "Umum"),
      );
    },
    onRestoreData: (saved) => {
      if (saved && typeof saved === "object") {
        setDocForm({
          ...createEmptyDokumenForm(),
          ...saved,
          acaraId: saved.acaraId ? Number(saved.acaraId) || null : null,
        });
      }
    },
    onRestoreFiles: (savedFiles) => {
      setPendingFile(savedFiles[0] || null);
    },
  });

  // Opsi form
  const sekbidNames = React.useMemo(
    () =>
      (sekbidQuery.data || []).map((s) => s.nama || "").filter(Boolean),
    [sekbidQuery.data],
  );

  const acaraOptions = React.useMemo(() => {
    const list = acaraList.slice();
    if (acara && !list.some((a) => a.id === acara.id)) list.unshift(acara);
    return [
      { value: "", label: "Tanpa Acara" },
      ...list.map((a) => ({
        value: String(a.id),
        label: a.nama || `Acara #${a.id}`,
      })),
    ];
  }, [acaraList, acara]);

  const acaraDivisiOptions = React.useMemo(
    () =>
      divisiOptionsFrom(
        sekbidNames,
        acara ? [acara] : [],
        acaraForm.divisi,
      ),
    [sekbidNames, acara, acaraForm.divisi],
  );

  const docDivisiOptions = React.useMemo(
    () =>
      divisiOptionsFrom(
        sekbidNames,
        [...(acara ? [acara] : []), ...docs],
        docForm.divisi,
      ),
    [sekbidNames, acara, docs, docForm.divisi],
  );

  const acaraTahunOptions = React.useMemo(
    () => tahunOptionsFrom(acara ? [acara] : [], acaraForm.tahun),
    [acara, acaraForm.tahun],
  );

  const docTahunOptions = React.useMemo(
    () =>
      tahunOptionsFrom(
        [...(acara ? [acara] : []), ...docs],
        docForm.tahun,
      ),
    [acara, docs, docForm.tahun],
  );

  const kategoriOptions = React.useMemo(
    () => kategoriOptionsFrom(docs, docForm.kategori),
    [docs, docForm.kategori],
  );

  const totalBytes = React.useMemo(
    () => docs.reduce((sum, d) => sum + Number(d.ukuran_bytes || 0), 0),
    [docs],
  );

  function openEditAcara() {
    if (!butuh("dokumen")) return;
    if (!acara) return;
    if (!canManageAcara) {
      toast.info("Acara ini milik angkatan lain (hanya lihat).");
      return;
    }
    setAcaraForm({
      nama: acara.nama || "",
      deskripsi: acara.deskripsi || "",
      tanggal: acara.tanggal || "",
      lokasi: acara.lokasi || "",
      tahun: Number(acara.tahun) || new Date().getFullYear(),
      divisi: acara.divisi || "Umum",
    });
    setAcaraSheetOpen(true);
  }

  function closeAcaraSheet() {
    if (saveAcaraMutation.isPending) return;
    setAcaraSheetOpen(false);
  }

  function handleClearAcaraDraft() {
    acaraDraft.clearDraft();
    if (acara) {
      setAcaraForm({
        nama: acara.nama || "",
        deskripsi: acara.deskripsi || "",
        tanggal: acara.tanggal || "",
        lokasi: acara.lokasi || "",
        tahun: Number(acara.tahun) || new Date().getFullYear(),
        divisi: acara.divisi || "Umum",
      });
    } else {
      setAcaraForm(createEmptyAcaraForm());
    }
    toast.info("Draft acara dibuang.");
  }

  function openCreateDoc() {
    if (!butuh("dokumen")) return;
    if (!acara) return;
    if (!canManageAcara) {
      toast.info("Acara ini milik angkatan lain (hanya lihat).");
      return;
    }
    setEditingDoc(null);
    setDocForm(
      createEmptyDokumenForm(acara.divisi || "Umum", acaraId, {
        tahun: Number(acara.tahun) || new Date().getFullYear(),
      }),
    );
    setPendingFile(null);
    setUploadPct(null);
    setDocSheetOpen(true);
  }

  function openEditDoc(item: DokumenRow) {
    if (!butuh("dokumen")) return;
    if (!canManageItem(item)) {
      toast.info("Dokumen ini milik angkatan lain (hanya lihat).");
      return;
    }
    setEditingDoc(item);
    setDocForm({
      nama: item.nama || "",
      kategori: kategoriLabel(item.kategori),
      tahun: Number(item.tahun) || new Date().getFullYear(),
      divisi: item.divisi || "Umum",
      deskripsi: item.deskripsi || "",
      acaraId: item.acara_id ?? acaraId ?? null,
    });
    setPendingFile(null);
    setUploadPct(null);
    setDocSheetOpen(true);
  }

  function closeDocSheet() {
    if (saveDocMutation.isPending) return;
    setDocSheetOpen(false);
    setPendingFile(null);
    setUploadPct(null);
  }

  function handleClearDocDraft() {
    dokumenDraft.clearDraft();
    setPendingFile(null);
    if (editingDoc) {
      setDocForm({
        nama: editingDoc.nama || "",
        kategori: kategoriLabel(editingDoc.kategori),
        tahun: Number(editingDoc.tahun) || new Date().getFullYear(),
        divisi: editingDoc.divisi || "Umum",
        deskripsi: editingDoc.deskripsi || "",
        acaraId: editingDoc.acara_id ?? acaraId ?? null,
      });
    } else if (acara) {
      setDocForm(
        createEmptyDokumenForm(acara.divisi || "Umum", acaraId, {
          tahun: Number(acara.tahun) || new Date().getFullYear(),
        }),
      );
    } else {
      setDocForm(createEmptyDokumenForm());
    }
    toast.info("Draft dokumen dibuang.");
  }

  function handlePickFile(file: File | null | undefined) {
    if (!file) return;
    const err = validasiFileDokumen(file);
    if (err) {
      toast.error(err);
      return;
    }
    setPendingFile(file);
    setDocForm((prev) => {
      if (prev.nama.trim()) return prev;
      const base = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[_]+/g, " ")
        .trim();
      if (!base) return prev;
      return { ...prev, nama: base.slice(0, 160) };
    });
  }

  // Mutations Acara
  const saveAcaraMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!acara) throw new Error("Acara tidak ditemukan.");
      if (!acaraForm.nama.trim()) throw new Error("Nama acara wajib diisi.");
      if (acaraForm.tahun < 1900 || acaraForm.tahun > 2100) {
        throw new Error("Tahun acara tidak valid.");
      }
      await updateDokumenAcara({
        userId: user.id,
        id: acara.id,
        form: acaraForm,
      });
      return acaraForm.nama.trim();
    },
    onSuccess: (nama) => {
      void queryClient.invalidateQueries({ queryKey: ["dokumen-acara"] });
      void aktivitasCatat("update_dokumen_acara", "Acara Dokumen", nama, user);
      acaraDraft.clearDraft();
      toast.success("Acara berhasil diperbarui!");
      setAcaraSheetOpen(false);
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan acara.",
      );
    },
  });

  const deleteAcaraMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!acara) throw new Error("Acara tidak ditemukan.");
      await deleteDokumenAcara({ userId: user.id, id: acara.id });
      return acara;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["dokumen-acara"] });
      void queryClient.invalidateQueries({ queryKey: ["dokumen"] });
      void aktivitasCatat("hapus_dokumen_acara", "Acara Dokumen", item.nama, user);
      toast.success(
        "Acara dihapus. Dokumen di dalamnya tetap tersimpan sebagai dokumen tanpa acara.",
      );
      setDeleteAcaraOpen(false);
      navigate("/dokumen", { replace: true });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus acara.",
      );
    },
  });

  // Mutations Dokumen
  const saveDocMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!docForm.nama.trim()) throw new Error("Nama dokumen wajib diisi.");
      if (!editingDoc && !pendingFile) {
        throw new Error("Pilih file dokumen yang akan diunggah.");
      }
      if (docForm.tahun < 1900 || docForm.tahun > 2100) {
        throw new Error("Tahun dokumen tidak valid.");
      }

      setUploadPct(0);

      if (editingDoc) {
        await updateDokumenWithFile({
          userId: user.id,
          pengunggah: user.nama || user.username || "",
          existing: editingDoc,
          form: docForm,
          newFile: pendingFile,
          onUploadProgress: (pct) => setUploadPct(pct),
        });
        return {
          mode: "edit" as const,
          id: editingDoc.id,
          nama: docForm.nama.trim(),
        };
      }

      const newId = await createDokumenWithFile({
        userId: user.id,
        angkatanId: acara?.angkatan_id ?? angkatanAktif,
        pengunggah: user.nama || user.username || "",
        form: docForm,
        file: pendingFile!,
        onUploadProgress: (pct) => setUploadPct(pct),
      });
      return { mode: "create" as const, id: newId, nama: docForm.nama.trim() };
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["dokumen"] });
      void aktivitasCatat(
        res.mode === "edit" ? "update_dokumen" : "buat_dokumen",
        "Dokumen",
        res.nama,
        user,
      );
      dokumenDraft.clearDraft();
      toast.success(
        res.mode === "create"
          ? "Dokumen berhasil diunggah ke acara ini!"
          : "Dokumen berhasil diperbarui!",
      );
      setDocSheetOpen(false);
      setPendingFile(null);
      setUploadPct(null);
      setEditingDoc(null);
    },
    onError: (err) => {
      setUploadPct(null);
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan dokumen.",
      );
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: async (item: DokumenRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteDokumenWithFile({ userId: user.id, item });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["dokumen"] });
      void aktivitasCatat("hapus_dokumen", "Dokumen", item.nama, user);
      toast.success("Dokumen dan filenya di R2 berhasil dihapus.");
      setDeleteDocTarget(null);
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus dokumen.",
      );
    },
  });

  function handleSaveAcaraSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!saveAcaraMutation.isPending) saveAcaraMutation.mutate();
  }

  function handleSaveDocSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!saveDocMutation.isPending) saveDocMutation.mutate();
  }

  // State tampilan khusus (setelah semua hooks)
  if (!validId) {
    return (
      <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-8 text-center shadow-[5px_5px_0_var(--sh)] space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] text-[var(--gray)]">
          <CalendarDays className="h-7 w-7" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-black text-[var(--ink)]">
            Acara tidak ditemukan
          </h3>
          <p className="text-xs font-semibold text-[var(--gray)]">
            Alamat acara tidak valid.
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate("/dokumen")}>
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Daftar Acara</span>
        </Button>
      </div>
    );
  }

  if (acaraQuery.isPending) {
    return <BroadcastDetailSkeleton />;
  }

  if (acaraQuery.isError) {
    return (
      <div className="rounded-[20px] border-[3px] border-[var(--red)] bg-[var(--tone-red-bg)] p-8 text-center shadow-[5px_5px_0_var(--sh)] space-y-4">
        <p className="text-sm font-black text-[var(--tone-red-fg)]">
          Gagal memuat acara. Cek koneksi internetmu.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button size="sm" onClick={() => void acaraQuery.refetch()}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/dokumen")}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Daftar Acara</span>
          </Button>
        </div>
      </div>
    );
  }

  if (!acara) {
    return (
      <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-8 text-center shadow-[5px_5px_0_var(--sh)] space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] text-[var(--gray)]">
          <CalendarDays className="h-7 w-7" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-black text-[var(--ink)]">
            Acara tidak ditemukan
          </h3>
          <p className="text-xs font-semibold text-[var(--gray)]">
            Data acara mungkin sudah dihapus atau berasal dari tautan yang tidak
            valid.
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate("/dokumen")}>
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Daftar Acara</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar Navigasi */}
      <div className="flex items-center">
        <Button variant="outline" size="sm" onClick={() => navigate("/dokumen")}>
          <ArrowLeft className="h-4 w-4" />
          <span>Daftar Acara</span>
        </Button>
      </div>

      {/* Kartu Header Acara */}
      <article className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[6px_6px_0_var(--sh)]">
        <div className="osis-stripe" aria-hidden="true" />
        <div className="p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-[0.12em] text-[var(--gray)]">
              <CalendarDays
                className="h-3.5 w-3.5 text-[var(--red)]"
                strokeWidth={2.6}
              />
              <span>Arsip Acara</span>
              <span className="rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[10px] tracking-normal text-[var(--ink)]">
                Tahun {acara.tahun || "-"}
              </span>
              {acara.divisi && (
                <span className="rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[10px] tracking-normal text-[var(--ink)]">
                  {acara.divisi}
                </span>
              )}
            </div>
            <Badge variant="yellow">{docs.length} dokumen</Badge>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black leading-[1.12] tracking-[-0.025em] text-[var(--ink)] break-words">
              {acara.nama || "Tanpa Nama"}
            </h1>
            {acara.deskripsi && (
              <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-[var(--ink)]/90 break-words">
                {acara.deskripsi}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <OsisKvTile
              label="Tanggal"
              value={acara.tanggal ? fmtTanggalLengkap(acara.tanggal) : "-"}
              icon={CalendarDays}
              tone="blue"
            />
            <OsisKvTile
              label="Lokasi"
              value={acara.lokasi || "-"}
              icon={MapPin}
              tone="green"
            />
            <OsisKvTile
              label="Divisi"
              value={acara.divisi || "Umum"}
              icon={Layers}
              tone="purple"
            />
            <OsisKvTile
              label="Pengunggah"
              value={acara.pengunggah || "-"}
              icon={User}
              tone="red"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] px-4 py-3 text-xs sm:text-[13px] font-bold text-[var(--ink)] shadow-[3px_3px_0_var(--sh)]">
            <span className="inline-flex items-center gap-1.5">
              <FolderOpen className="h-4 w-4 shrink-0 text-[var(--red)]" />
              <b className="font-black">{docs.length} dokumen</b>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="h-4 w-4 shrink-0 text-[var(--red)]" />
              <b className="font-black">{formatBytes(totalBytes)}</b>
            </span>
            {acara.created_at && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 shrink-0 text-[var(--red)]" />
                <span className="text-[var(--gray)]">Dibuat</span>
                <b className="font-black">{fmtTanggal(acara.created_at)}</b>
              </span>
            )}
          </div>
        </div>
      </article>

      {/* Daftar Dokumen Acara */}
      <section className="space-y-3">
        {docsQuery.isPending ? (
          <CardGridSkeleton count={3} cols={1} mediaAspect="none" />
        ) : docsQuery.isError && docs.length === 0 ? (
          <div className="rounded-[18px] border-[2.5px] border-[var(--red)] bg-[var(--tone-red-bg)] p-5 text-center space-y-3">
            <p className="text-sm font-black text-[var(--tone-red-fg)]">
              Gagal memuat dokumen acara. Cek koneksi internetmu.
            </p>
            <Button size="sm" onClick={() => void docsQuery.refetch()}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Coba Lagi</span>
            </Button>
          </div>
        ) : docs.length === 0 ? (
          <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--surface)] p-10 text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
              <FolderOpen className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <div className="text-base font-black text-[var(--ink)]">
                Belum ada dokumen di acara ini
              </div>
              <p className="text-xs font-semibold text-[var(--gray)]">
                {canManageAcara
                  ? "Unggah proposal, rundown, LPJ, atau dokumen lain yang berkaitan dengan acara ini."
                  : "Belum ada dokumen yang diunggah ke acara ini."}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {docs.map((item) => (
              <DokumenDocCard
                key={item.id}
                item={item}
                canManage={canManageItem(item)}
                downloading={downloadingId === item.id}
                onEdit={openEditDoc}
                onDelete={setDeleteDocTarget}
                onDownload={handleDownload}
                onCopyLink={handleCopyLink}
              />
            ))}
            <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-bold text-[var(--gray)]">
              <span>— Semua dokumen acara ini sudah ditampilkan —</span>
            </div>
          </div>
        )}
      </section>

      <OsisFab
        actions={
          canManageAcara
            ? [
                {
                  id: "unggah-dokumen",
                  label: "Unggah Dokumen",
                  icon: Upload,
                  primary: true,
                  onClick: openCreateDoc,
                },
                {
                  id: "edit-acara",
                  label: "Edit Acara",
                  icon: Pencil,
                  onClick: openEditAcara,
                },
                {
                  id: "hapus-acara",
                  label: "Hapus Acara",
                  icon: Trash2,
                  onClick: () => setDeleteAcaraOpen(true),
                },
              ]
            : []
        }
      />

      {/* Sheet Edit Acara */}
      <DokumenAcaraFormSheet
        open={acaraSheetOpen}
        editingItem={acara}
        form={acaraForm}
        setForm={setAcaraForm}
        divisiOptions={acaraDivisiOptions}
        tahunOptions={acaraTahunOptions}
        isSaving={saveAcaraMutation.isPending}
        draftRestored={acaraDraft.restored}
        draftSavedAt={acaraDraft.savedAt}
        onClose={closeAcaraSheet}
        onSubmit={handleSaveAcaraSubmit}
        onDiscardDraft={handleClearAcaraDraft}
      />

      {/* Sheet Buat / Edit Dokumen */}
      <DokumenFormSheet
        open={docSheetOpen}
        editingItem={editingDoc}
        form={docForm}
        setForm={setDocForm}
        acaraOptions={acaraOptions}
        kategoriOptions={kategoriOptions}
        divisiOptions={docDivisiOptions}
        tahunOptions={docTahunOptions}
        pendingFile={pendingFile}
        uploadPct={uploadPct}
        isSaving={saveDocMutation.isPending}
        draftRestored={dokumenDraft.restored}
        draftSavedAt={dokumenDraft.savedAt}
        draftFileCount={dokumenDraft.restoredFileCount}
        onClose={closeDocSheet}
        onSubmit={handleSaveDocSubmit}
        onPickFile={handlePickFile}
        onClearPickedFile={() => setPendingFile(null)}
        onDiscardDraft={handleClearDocDraft}
      />

      {/* Dialog Konfirmasi Hapus Acara */}
      <ConfirmDialog
        open={deleteAcaraOpen}
        onOpenChange={(o) =>
          !o && !deleteAcaraMutation.isPending && setDeleteAcaraOpen(false)
        }
        title="Hapus Acara?"
        description={`Acara "${acara.nama || ""}" akan dihapus permanen. Dokumen di dalamnya tidak ikut terhapus, tetapi akan menjadi dokumen tanpa acara.`}
        confirmLabel={
          deleteAcaraMutation.isPending ? "Menghapus..." : "Ya, Hapus"
        }
        variant="destructive"
        loading={deleteAcaraMutation.isPending}
        onConfirm={() => deleteAcaraMutation.mutate()}
      />

      {/* Dialog Konfirmasi Hapus Dokumen */}
      <ConfirmDialog
        open={Boolean(deleteDocTarget)}
        onOpenChange={(o) =>
          !o && !deleteDocMutation.isPending && setDeleteDocTarget(null)
        }
        title="Hapus Dokumen?"
        description={`Dokumen "${deleteDocTarget?.nama || ""}" beserta filenya di Cloudflare R2 akan dihapus permanen dan tidak bisa dikembalikan.`}
        confirmLabel={
          deleteDocMutation.isPending ? "Menghapus..." : "Ya, Hapus"
        }
        variant="destructive"
        loading={deleteDocMutation.isPending}
        onConfirm={() => {
          if (deleteDocTarget) deleteDocMutation.mutate(deleteDocTarget);
        }}
      />
    </div>
  );
}
