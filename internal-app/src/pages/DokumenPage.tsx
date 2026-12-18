import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarPlus,
  FileText,
  FolderOpen,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  createDokumenAcara,
  createDokumenWithFile,
  deleteDokumenAcara,
  deleteDokumenWithFile,
  fetchDokumenAcaraList,
  fetchDokumenList,
  updateDokumenAcara,
  updateDokumenWithFile,
  validasiFileDokumen,
  type DokumenAcaraFormPayload,
  type DokumenAcaraRow,
  type DokumenFormPayload,
  type DokumenRow,
} from "@/api/dokumen";
import { fetchSekbidList } from "@/api/kalender";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { cn } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  computeArsipStats,
  createEmptyAcaraForm,
  createEmptyDokumenForm,
  divisiOptionsFrom,
  kategoriLabel,
  kategoriOptionsFrom,
  tahunOptionsFrom,
} from "@/components/dokumen/dokumen-helpers";
import { useDokumenFileActions } from "@/hooks/useDokumenFileActions";
import { DokumenAcaraFormSheet } from "@/components/dokumen/DokumenAcaraFormSheet";
import { DokumenAcaraListPanel } from "@/components/dokumen/DokumenAcaraListPanel";
import { DokumenFormSheet } from "@/components/dokumen/DokumenFormSheet";
import { DokumenLooseDocsPanel } from "@/components/dokumen/DokumenLooseDocsPanel";
import { DokumenSidebarSummary } from "@/components/dokumen/DokumenSidebarSummary";

type DokumenViewFilter = "semua" | "acara" | "tanpa-acara";

const VIEW_FILTERS: Array<{
  value: DokumenViewFilter;
  label: string;
  icon: LucideIcon;
  activeClass: string;
}> = [
  {
    value: "acara",
    label: "Dokumen Acara",
    icon: CalendarDays,
    activeClass: "bg-[var(--yellow)] text-[var(--on-yellow)]",
  },
  {
    value: "tanpa-acara",
    label: "Dokumen Tanpa Acara",
    icon: FileText,
    activeClass: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  },
  {
    value: "semua",
    label: "Semua Dokumen",
    icon: FolderOpen,
    activeClass: "bg-[var(--inv-bg)] text-[var(--inv-fg)]",
  },
];

export function DokumenPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, angkatanAktif, isLintasAngkatan, bisa, butuh } = useAuth();

  const canManage = bisa("dokumen");

  // Filter daftar acara
  const [q, setQ] = React.useState("");
  const [tahunFilter, setTahunFilter] = React.useState("");
  const [divisiFilter, setDivisiFilter] = React.useState("");
  const [viewFilter, setViewFilter] =
    React.useState<DokumenViewFilter>("semua");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  // Sheet Acara
  const [acaraSheetOpen, setAcaraSheetOpen] = React.useState(false);
  const [editingAcara, setEditingAcara] =
    React.useState<DokumenAcaraRow | null>(null);
  const [acaraForm, setAcaraForm] = React.useState<DokumenAcaraFormPayload>(
    () => createEmptyAcaraForm(),
  );

  // Sheet Dokumen
  const [docSheetOpen, setDocSheetOpen] = React.useState(false);
  const [editingDoc, setEditingDoc] = React.useState<DokumenRow | null>(null);
  const [docForm, setDocForm] = React.useState<DokumenFormPayload>(() =>
    createEmptyDokumenForm(),
  );
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [uploadPct, setUploadPct] = React.useState<number | null>(null);

  // Hapus & unduh
  const [deleteAcaraTarget, setDeleteAcaraTarget] =
    React.useState<DokumenAcaraRow | null>(null);
  const [deleteDocTarget, setDeleteDocTarget] =
    React.useState<DokumenRow | null>(null);
  const { downloadingId, handleDownload, handleCopyLink } =
    useDokumenFileActions();

  const dokumenFiles = React.useMemo(
    () => (pendingFile ? [pendingFile] : []),
    [pendingFile],
  );

  const acaraDraft = useFormDraft<DokumenAcaraFormPayload>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "dokumen-acara",
          editingAcara ? `edit:${editingAcara.id}` : "create",
        )
      : null,
    active: acaraSheetOpen,
    data: acaraForm,
    isDirty: (d) => {
      if (editingAcara) {
        return (
          d.nama !== editingAcara.nama ||
          d.deskripsi !== editingAcara.deskripsi ||
          d.tanggal !== (editingAcara.tanggal || "") ||
          d.lokasi !== editingAcara.lokasi ||
          Number(d.tahun) !== Number(editingAcara.tahun) ||
          d.divisi !== (editingAcara.divisi || "Umum")
        );
      }
      return Boolean(
        d.nama.trim() ||
          d.deskripsi.trim() ||
          d.lokasi.trim() ||
          d.tanggal.trim(),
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
          editingDoc ? `edit:${editingDoc.id}` : "create",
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
          (d.divisi && d.divisi !== "Umum") ||
          d.acaraId,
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

  // Queries
  const acaraQuery = useQuery({
    queryKey: ["dokumen-acara", angkatanAktif],
    queryFn: () => fetchDokumenAcaraList(angkatanAktif),
  });

  const docQuery = useQuery({
    queryKey: ["dokumen", angkatanAktif],
    queryFn: () => fetchDokumenList(angkatanAktif),
  });

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
    staleTime: 10 * 60_000,
  });

  const acaraList = React.useMemo(
    () => acaraQuery.data || [],
    [acaraQuery.data],
  );
  const docs = React.useMemo(() => docQuery.data || [], [docQuery.data]);

  const acaraIds = React.useMemo(
    () => new Set(acaraList.map((a) => a.id)),
    [acaraList],
  );

  const docsByAcara = React.useMemo(() => {
    const map = new Map<number, DokumenRow[]>();
    for (const doc of docs) {
      if (doc.acara_id && acaraIds.has(doc.acara_id)) {
        const arr = map.get(doc.acara_id);
        if (arr) arr.push(doc);
        else map.set(doc.acara_id, [doc]);
      }
    }
    return map;
  }, [docs, acaraIds]);

  const looseDocs = React.useMemo(() => {
    if (acaraQuery.isPending) return [];
    return docs.filter((doc) => !doc.acara_id || !acaraIds.has(doc.acara_id));
  }, [docs, acaraIds, acaraQuery.isPending]);

  const canManageAcara = React.useCallback(
    (item: DokumenAcaraRow | null | undefined) => {
      if (!canManage || !item) return false;
      if (isLintasAngkatan) return true;
      if (!item.angkatan_id || !angkatanAktif) return true;
      return Number(item.angkatan_id) === Number(angkatanAktif);
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  const canManageItem = React.useCallback(
    (item: DokumenRow | null | undefined) => {
      if (!canManage || !item) return false;
      if (isLintasAngkatan) return true;
      if (!item.angkatan_id || !angkatanAktif) return true;
      return Number(item.angkatan_id) === Number(angkatanAktif);
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  // Statistik & agregasi
  const stats = React.useMemo(
    () => computeArsipStats(acaraList, docs),
    [acaraList, docs],
  );

  const divisiCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const acara of acaraList) {
      const label = (acara.divisi || "Umum").trim() || "Umum";
      map.set(label, (map.get(label) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [acaraList]);

  const tahunList = React.useMemo(() => {
    const set = new Set<number>();
    for (const acara of acaraList) {
      if (Number.isFinite(acara.tahun) && acara.tahun > 1900) {
        set.add(acara.tahun);
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [acaraList]);

  const sekbidNames = React.useMemo(
    () =>
      (sekbidQuery.data || []).map((s) => s.nama || "").filter(Boolean),
    [sekbidQuery.data],
  );

  const acaraDivisiOptions = React.useMemo(
    () =>
      divisiOptionsFrom(
        sekbidNames,
        [...acaraList, ...docs],
        acaraForm.divisi,
      ),
    [sekbidNames, acaraList, docs, acaraForm.divisi],
  );

  const docDivisiOptions = React.useMemo(
    () =>
      divisiOptionsFrom(
        sekbidNames,
        [...acaraList, ...docs],
        docForm.divisi,
      ),
    [sekbidNames, acaraList, docs, docForm.divisi],
  );

  const acaraTahunOptions = React.useMemo(
    () => tahunOptionsFrom(acaraList, acaraForm.tahun),
    [acaraList, acaraForm.tahun],
  );

  const docTahunOptions = React.useMemo(
    () => tahunOptionsFrom([...acaraList, ...docs], docForm.tahun),
    [acaraList, docs, docForm.tahun],
  );

  const kategoriOptions = React.useMemo(
    () => kategoriOptionsFrom(docs, docForm.kategori),
    [docs, docForm.kategori],
  );

  const acaraOptions = React.useMemo(
    () => [
      { value: "", label: "Tanpa Acara" },
      ...acaraList.map((a) => ({
        value: String(a.id),
        label: a.nama || `Acara #${a.id}`,
      })),
    ],
    [acaraList],
  );

  // Filter acara
  const filteredAcara = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    const div = divisiFilter.trim().toLowerCase();
    return acaraList.filter((acara) => {
      if (tahunFilter && String(acara.tahun) !== tahunFilter) return false;
      if (div && (acara.divisi || "Umum").toLowerCase() !== div) return false;
      if (query) {
        const hay = [
          acara.nama,
          acara.deskripsi,
          acara.lokasi,
          acara.divisi,
          acara.pengunggah,
          acara.tahun,
          acara.tanggal,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [acaraList, q, tahunFilter, divisiFilter]);

  const filteredLooseDocs = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    const div = divisiFilter.trim().toLowerCase();
    return looseDocs.filter((doc) => {
      if (tahunFilter && String(doc.tahun) !== tahunFilter) return false;
      if (div && (doc.divisi || "Umum").toLowerCase() !== div) return false;
      if (query) {
        const hay = [
          doc.nama,
          doc.deskripsi,
          doc.kategori,
          doc.divisi,
          doc.pengunggah,
          doc.tahun,
          doc.file_type,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [looseDocs, q, tahunFilter, divisiFilter]);

  const activeFilterCount =
    (tahunFilter ? 1 : 0) + (divisiFilter ? 1 : 0);

  function resetFilters() {
    setQ("");
    setTahunFilter("");
    setDivisiFilter("");
  }

  function openCreateAcara() {
    if (!butuh("dokumen")) return;
    setEditingAcara(null);
    setAcaraForm(createEmptyAcaraForm());
    setAcaraSheetOpen(true);
  }

  function openEditAcara(item: DokumenAcaraRow) {
    if (!butuh("dokumen")) return;
    if (!canManageAcara(item)) {
      toast.info("Acara ini milik angkatan lain (hanya lihat).");
      return;
    }
    setEditingAcara(item);
    setAcaraForm({
      nama: item.nama || "",
      deskripsi: item.deskripsi || "",
      tanggal: item.tanggal || "",
      lokasi: item.lokasi || "",
      tahun: Number(item.tahun) || new Date().getFullYear(),
      divisi: item.divisi || "Umum",
    });
    setAcaraSheetOpen(true);
  }

  function closeAcaraSheet() {
    if (saveAcaraMutation.isPending) return;
    setAcaraSheetOpen(false);
  }

  function handleClearAcaraDraft() {
    acaraDraft.clearDraft();
    if (editingAcara) {
      setAcaraForm({
        nama: editingAcara.nama || "",
        deskripsi: editingAcara.deskripsi || "",
        tanggal: editingAcara.tanggal || "",
        lokasi: editingAcara.lokasi || "",
        tahun: Number(editingAcara.tahun) || new Date().getFullYear(),
        divisi: editingAcara.divisi || "Umum",
      });
    } else {
      setAcaraForm(createEmptyAcaraForm());
    }
    toast.info("Draft acara dibuang.");
  }

  function openCreateDoc() {
    if (!butuh("dokumen")) return;
    setEditingDoc(null);
    setDocForm(createEmptyDokumenForm());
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
      acaraId: item.acara_id ?? null,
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
        acaraId: editingDoc.acara_id ?? null,
      });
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
      if (!acaraForm.nama.trim()) throw new Error("Nama acara wajib diisi.");
      if (acaraForm.tahun < 1900 || acaraForm.tahun > 2100) {
        throw new Error("Tahun acara tidak valid.");
      }
      if (editingAcara) {
        await updateDokumenAcara({
          userId: user.id,
          id: editingAcara.id,
          form: acaraForm,
        });
        return {
          mode: "edit" as const,
          id: editingAcara.id,
          nama: acaraForm.nama.trim(),
        };
      }
      const newId = await createDokumenAcara({
        userId: user.id,
        angkatanId: angkatanAktif,
        pengunggah: user.nama || user.username || "",
        form: acaraForm,
      });
      return { mode: "create" as const, id: newId, nama: acaraForm.nama.trim() };
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["dokumen-acara"] });
      void aktivitasCatat(
        res.mode === "edit" ? "update_dokumen_acara" : "buat_dokumen_acara",
        "Acara Dokumen",
        res.nama,
        user,
      );
      acaraDraft.clearDraft();
      toast.success(
        res.mode === "create"
          ? "Acara berhasil dibuat! Buka acaranya untuk mengunggah dokumen."
          : "Acara berhasil diperbarui!",
      );
      setAcaraSheetOpen(false);
      setEditingAcara(null);
      if (res.mode === "create") {
        navigate(`/dokumen/view/${res.id}`);
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan acara.",
      );
    },
  });

  const deleteAcaraMutation = useMutation({
    mutationFn: async (item: DokumenAcaraRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteDokumenAcara({ userId: user.id, id: item.id });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["dokumen-acara"] });
      void queryClient.invalidateQueries({ queryKey: ["dokumen"] });
      void aktivitasCatat("hapus_dokumen_acara", "Acara Dokumen", item.nama, user);
      toast.success(
        "Acara dihapus. Dokumen di dalamnya tetap tersimpan sebagai dokumen tanpa acara.",
      );
      setDeleteAcaraTarget(null);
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
        return { mode: "edit" as const, id: editingDoc.id, nama: docForm.nama.trim() };
      }

      const newId = await createDokumenWithFile({
        userId: user.id,
        angkatanId: angkatanAktif,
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
          ? "Dokumen berhasil diunggah ke arsip!"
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

  return (
    <div className="space-y-5">
      {/* Header Search & Filter Drawer */}
      <OsisSearchBar
        value={q}
        onChange={setQ}
        placeholder="Cari nama acara, dokumen, lokasi, deskripsi, atau pengunggah..."
        activeFilterCount={activeFilterCount}
        showReset={Boolean(q || activeFilterCount > 0)}
        onReset={resetFilters}
        filterTitle="Filter Dokumen"
      >
        <div className="osis-sb-field grow">
          <label htmlFor="dokFilterTahun">Tahun</label>
          <OsisDropdown
            id="dokFilterTahun"
            size="sm"
            value={tahunFilter}
            onChange={setTahunFilter}
            options={[
              { value: "", label: "Semua tahun" },
              ...tahunList.map((y) => ({
                value: String(y),
                label: String(y),
              })),
            ]}
          />
        </div>

        <div className="osis-sb-field grow">
          <label htmlFor="dokFilterDivisi">Divisi / Sekbid</label>
          <OsisDropdown
            id="dokFilterDivisi"
            size="sm"
            value={divisiFilter}
            onChange={setDivisiFilter}
            options={[
              { value: "", label: "Semua divisi" },
              ...divisiCounts.map((d) => ({
                value: d.label,
                label: d.label,
              })),
            ]}
          />
        </div>
      </OsisSearchBar>

      {/* Hero Banner */}
      <OsisHero
        icon={CalendarDays}
        iconTone="yellow"
        kicker="SEKRETARIS OSIS"
        title="Arsip Dokumen Acara"
        subtitle="Kelompokkan proposal, rundown, LPJ, surat, dan dokumen OSIS per acara di Cloudflare R2 — buka acaranya untuk melihat semua isi dan mengunggah file baru."
      />

      {/* Filter Tipe Dokumen */}
      <div className="grid grid-cols-3 gap-1.5 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1.5 shadow-[2.5px_2.5px_0_var(--sh)]">
        {VIEW_FILTERS.map((opt) => {
          const Icon = opt.icon;
          const active = viewFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => setViewFilter(opt.value)}
              className={cn(
                "flex min-h-[38px] items-center justify-center gap-1.5 rounded-[11px] px-2 py-2 text-center text-[10.5px] font-black leading-tight tracking-wide transition-all cursor-pointer sm:text-xs",
                active
                  ? `border-[2.5px] border-[var(--bd)] shadow-[2.5px_2.5px_0_var(--sh)] ${opt.activeClass}`
                  : "border-[2.5px] border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Workspace 70/30 Desktop + Sticky Mobile Tabs */}
      <OsisWorkspace
        mainLabel={
          viewFilter === "tanpa-acara"
            ? "Dokumen Tanpa Acara"
            : viewFilter === "acara"
              ? "Dokumen Acara"
              : "Semua Dokumen"
        }
        sideLabel="Ringkasan"
        mainIcon={
          viewFilter === "tanpa-acara"
            ? FileText
            : viewFilter === "acara"
              ? CalendarDays
              : FolderOpen
        }
        mainBadge={
          viewFilter === "tanpa-acara"
            ? filteredLooseDocs.length
            : viewFilter === "acara"
              ? filteredAcara.length
              : filteredAcara.length + filteredLooseDocs.length
        }
        sideBadge={
          stats.dokumenLepas > 0
            ? `${stats.dokumenLepas} tanpa acara`
            : undefined
        }
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        {/* KIRI 70%: Dokumen Acara + Dokumen Tanpa Acara */}
        <div className="osis-main space-y-5">
          {viewFilter !== "tanpa-acara" && (
            <DokumenAcaraListPanel
              rows={filteredAcara}
              totalCount={acaraList.length}
              docsByAcara={docsByAcara}
              isPending={acaraQuery.isPending}
              isError={acaraQuery.isError}
              canManage={canManage}
              canManageAcara={canManageAcara}
              onEdit={openEditAcara}
              onDelete={setDeleteAcaraTarget}
              onResetFilters={resetFilters}
              onRefetch={() => void acaraQuery.refetch()}
              onCreate={openCreateAcara}
            />
          )}

          {viewFilter !== "acara" && (
            <DokumenLooseDocsPanel
              rows={filteredLooseDocs}
              downloadingId={downloadingId}
              canManageItem={canManageItem}
              showEmpty={viewFilter === "tanpa-acara"}
              isPending={
                viewFilter === "tanpa-acara" &&
                (docQuery.isPending || acaraQuery.isPending)
              }
              onEdit={openEditDoc}
              onDelete={setDeleteDocTarget}
              onDownload={handleDownload}
              onCopyLink={handleCopyLink}
            />
          )}
        </div>

        {/* KANAN 30%: Ringkasan KPI + Divisi + Arsip Tahun */}
        <DokumenSidebarSummary
          stats={stats}
          divisiCounts={divisiCounts}
          tahunList={tahunList}
          divisiFilter={divisiFilter}
          tahunFilter={tahunFilter}
          hasFilters={Boolean(q || activeFilterCount > 0)}
          onSelectDivisi={(next) => {
            setDivisiFilter(next);
            setMobileTab("main");
          }}
          onSelectTahun={(next) => {
            setTahunFilter(next);
            setMobileTab("main");
          }}
          onResetFilters={resetFilters}
        />
      </OsisWorkspace>

      {/* FAB Buat Acara / Unggah Dokumen */}
      {canManage && (
        <OsisFab
          actions={[
            {
              id: "buat-acara",
              label: "Buat Acara",
              icon: CalendarPlus,
              primary: true,
              onClick: openCreateAcara,
            },
            {
              id: "unggah-dokumen",
              label: "Unggah Dokumen",
              icon: Upload,
              onClick: openCreateDoc,
            },
          ]}
        />
      )}

      {/* Sheet Buat / Edit Acara */}
      <DokumenAcaraFormSheet
        open={acaraSheetOpen}
        editingItem={editingAcara}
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
        open={Boolean(deleteAcaraTarget)}
        onOpenChange={(o) =>
          !o && !deleteAcaraMutation.isPending && setDeleteAcaraTarget(null)
        }
        title="Hapus Acara?"
        description={`Acara "${deleteAcaraTarget?.nama || ""}" akan dihapus permanen. Dokumen di dalamnya tidak ikut terhapus, tetapi akan menjadi dokumen tanpa acara.`}
        confirmLabel={
          deleteAcaraMutation.isPending ? "Menghapus..." : "Ya, Hapus"
        }
        variant="destructive"
        loading={deleteAcaraMutation.isPending}
        onConfirm={() => {
          if (deleteAcaraTarget) deleteAcaraMutation.mutate(deleteAcaraTarget);
        }}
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
