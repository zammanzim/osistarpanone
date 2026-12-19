import * as React from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Database,
  FileBarChart,
  FilePenLine,
  ListChecks,
  Loader2,
  MessagesSquare,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchWawancaraOverview,
  fetchWawancaraSesiDetail,
  hapusCalon,
  hapusPertanyaanMaster,
  isMissingWawancaraError,
  pastikanSesi,
  pastikanUrutanSesi,
  salinPertanyaanAngkatan,
  simpanHasilCalon,
  simpanPertanyaanMaster,
  simpanPetugasSesi,
  simpanTemplateHasil,
  tambahCalon,
  togglePentingPertanyaan,
  ubahCalon,
  type WawancaraCalon,
  type WawancaraHasilStatus,
  type WawancaraPertanyaan,
  type WawancaraSesi,
} from "@/api/wawancara";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisHero, useOsisTabGlider } from "@/components/osis/OsisKit";
import { WawancaraBankTab } from "@/components/wawancara/WawancaraBankTab";
import { WawancaraCalonListTab } from "@/components/wawancara/WawancaraCalonListTab";
import {
  WawancaraCalonSheet,
  type CalonFormValues,
} from "@/components/wawancara/WawancaraCalonSheet";
import { WawancaraHasilSheet } from "@/components/wawancara/WawancaraHasilSheet";
import { WawancaraHasilTab } from "@/components/wawancara/WawancaraHasilTab";
import {
  WawancaraSesiView,
  type WawancaraSesiMode,
} from "@/components/wawancara/WawancaraSesiView";
import { WawancaraTemplateSheet } from "@/components/wawancara/WawancaraTemplateSheet";
import {
  getPetugasIdsForSesi,
  parseKakasuhList,
  slugNama,
} from "@/components/wawancara/wawancara-helpers";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { cn } from "@/lib/utils";
import { NotFoundPage } from "./NotFoundPage";

export type WawancaraHubTab = "calon" | "hasil" | "pertanyaan";

function parseHubTab(
  raw: string | null | undefined,
  fallback: WawancaraHubTab,
): WawancaraHubTab {
  if (raw === "calon" || raw === "hasil" || raw === "pertanyaan") return raw;
  return fallback;
}

function parseSesiMode(
  raw: string | null | undefined,
  fallback: WawancaraSesiMode,
): WawancaraSesiMode {
  if (raw === "atur" || raw === "wawancara" || raw === "hasil") return raw;
  return fallback;
}

function buildWawancaraSesiUrl(
  calonId: number,
  mode: WawancaraSesiMode,
  step?: number,
): string {
  if (mode === "wawancara") {
    const soalNo = step !== undefined && step > 0 ? step + 1 : 0;
    return soalNo > 1
      ? `/wawancara/sesi/${calonId}/wawancara/${soalNo}`
      : `/wawancara/sesi/${calonId}/wawancara`;
  }
  if (mode === "hasil") return `/wawancara/sesi/${calonId}/hasil`;
  return `/wawancara/sesi/${calonId}`;
}

interface WawancaraPageProps {
  defaultTab?: WawancaraHubTab;
}

export function WawancaraPage({ defaultTab = "calon" }: WawancaraPageProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{
    calonId?: string;
    soal?: string;
    slug?: string;
  }>();
  const [searchParams] = useSearchParams();
  const { user, angkatanAktif, angkatanList, isSuper, bisa, butuh } = useAuth();

  const userId = user?.id || 0;
  const userNama = user?.nama || user?.username || "Pengurus";
  const canManage = bisa("wawancara");
  const cleanPathname = location.pathname.replace(/\/+$/, "");
  const invalidRouteParam = Boolean(
    (params.calonId && !/^\d+$/.test(params.calonId)) ||
      (params.soal && !/^\d+$/.test(params.soal)),
  );

  // Parse clean path params + legacy query params
  const routeCalonId = React.useMemo(() => {
    if (params.calonId && /^\d+$/.test(params.calonId)) {
      return Number(params.calonId);
    }
    const leg = Number(searchParams.get("calon") || 0);
    return Number.isFinite(leg) && leg > 0 ? leg : 0;
  }, [params.calonId, searchParams]);

  const routeSesiModeRaw = React.useMemo(() => {
    if (params.calonId) {
      if (cleanPathname.includes("/wawancara/sesi/") && cleanPathname.includes("/wawancara")) {
        const tail = cleanPathname.slice(cleanPathname.indexOf("/wawancara/sesi/") + 16);
        const parts = tail.split("/");
        return parts[1] || "atur";
      }
      if (cleanPathname.endsWith("/hasil")) return "hasil";
      if (cleanPathname.endsWith("/atur")) return "atur";
      return null;
    }
    return searchParams.get("test") === "true"
      ? "wawancara"
      : searchParams.get("mode");
  }, [params.calonId, cleanPathname, searchParams]);

  const routeSoalIndex = React.useMemo(() => {
    const raw = params.soal ?? searchParams.get("soal");
    const n = Number(raw || 1);
    return Number.isFinite(n) && n > 1 ? n - 1 : 0;
  }, [params.soal, searchParams]);

  const routeHasilSlug = React.useMemo(() => {
    if (params.slug) return decodeURIComponent(params.slug).trim();
    return String(searchParams.get("n") || "").trim();
  }, [params.slug, searchParams]);

  const routeTab = React.useMemo<WawancaraHubTab>(() => {
    if (routeHasilSlug) return "hasil";
    if (cleanPathname === "/wawancara/hasil" || cleanPathname.startsWith("/wawancara/hasil/")) {
      return "hasil";
    }
    if (cleanPathname === "/wawancara/pertanyaan") return "pertanyaan";
    if (cleanPathname === "/wawancara/calon") return "calon";
    return parseHubTab(searchParams.get("tab"), defaultTab);
  }, [routeHasilSlug, cleanPathname, searchParams, defaultTab]);

  // Hub tab
  const [activeTab, setActiveTab] = React.useState<WawancaraHubTab>(routeTab);
  const { containerRef: hubTabsRef, gliderRef: hubGliderRef } =
    useOsisTabGlider(activeTab);
  const [hubTabSwitched, setHubTabSwitched] = React.useState(false);
  const hubTabContentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!hubTabSwitched) return;
    const el = hubTabContentRef.current;
    if (!el) return;
    const timer = window.setTimeout(() => el.classList.remove("is-enter"), 1000);
    return () => window.clearTimeout(timer);
  }, [activeTab, hubTabSwitched]);

  // Active Sesi state
  const [activeCalonId, setActiveCalonId] = React.useState<number | null>(
    routeCalonId > 0 ? routeCalonId : null,
  );
  const [activeSesiId, setActiveSesiId] = React.useState<number | null>(null);
  const [openingSesi, setOpeningSesi] = React.useState(false);
  const [sesiInitMode, setSesiInitMode] = React.useState<WawancaraSesiMode>("atur");
  const [sesiInitStep, setSesiInitStep] = React.useState<number>(0);

  // Selected calon for Detail Surat in Hasil tab
  const [selectedHasilCalonId, setSelectedHasilCalonId] = React.useState<number | null>(null);

  // Backward-compat: alihkan query lama (?tab=, ?calon=, ?n=) ke clean URL
  const spString = searchParams.toString();
  React.useEffect(() => {
    if (!spString) return;
    const sp = new URLSearchParams(spString);
    const legCalon = Number(sp.get("calon") || 0);
    if (legCalon > 0) {
      const m =
        sp.get("test") === "true"
          ? "wawancara"
          : parseSesiMode(sp.get("mode"), "atur");
      const soalIdx = Math.max(0, (Number(sp.get("soal") || 1) || 1) - 1);
      navigate(buildWawancaraSesiUrl(legCalon, m, soalIdx), { replace: true });
      return;
    }
    const legSlug = String(sp.get("n") || "").trim();
    if (legSlug) {
      navigate(`/wawancara/hasil/${encodeURIComponent(legSlug)}`, {
        replace: true,
      });
      return;
    }
    const legTab = parseHubTab(sp.get("tab"), defaultTab);
    if (legTab === "hasil") {
      navigate("/wawancara/hasil", { replace: true });
    } else if (legTab === "pertanyaan") {
      navigate("/wawancara/pertanyaan", { replace: true });
    } else {
      navigate("/wawancara", { replace: true });
    }
  }, [spString, defaultTab, navigate]);

  // Sinkron hanya saat clean route benar-benar berpindah (cegah flicker race saat navigate)
  const prevLocRef = React.useRef(location.pathname + location.search);
  const activeCalonIdRef = React.useRef(activeCalonId);
  activeCalonIdRef.current = activeCalonId;
  const openingSesiRef = React.useRef(openingSesi);
  openingSesiRef.current = openingSesi;
  React.useEffect(() => {
    const curLoc = location.pathname + location.search;
    const prevLoc = prevLocRef.current;
    prevLocRef.current = curLoc;
    if (curLoc === prevLoc) return;
    if (routeCalonId > 0) return;
    if (activeCalonIdRef.current != null && !openingSesiRef.current) {
      setActiveCalonId(null);
      setActiveSesiId(null);
    }
    setActiveTab(routeTab);
    if (!routeHasilSlug) {
      setSelectedHasilCalonId(null);
    }
  }, [location.pathname, location.search, routeCalonId, routeTab, routeHasilSlug]);

  // Modals / Sheets
  const [calonSheetOpen, setCalonSheetOpen] = React.useState(false);
  const [editingCalon, setEditingCalon] = React.useState<WawancaraCalon | null>(null);
  const [savingCalon, setSavingCalon] = React.useState(false);
  const [deleteCalonTarget, setDeleteCalonTarget] = React.useState<WawancaraCalon | null>(
    null,
  );

  const [hasilSheetCalon, setHasilSheetCalon] = React.useState<WawancaraCalon | null>(null);
  const [savingHasil, setSavingHasil] = React.useState(false);

  const [templateSheetOpen, setTemplateSheetOpen] = React.useState(false);
  const [savingTemplate, setSavingTemplate] = React.useState(false);

  const [bankBusy, setBankBusy] = React.useState(false);

  // ================= QUERIES =================
  const overviewQuery = useQuery({
    queryKey: ["wawancara-overview", angkatanAktif],
    queryFn: () => fetchWawancaraOverview(angkatanAktif),
    enabled: userId > 0,
  });

  const overview = overviewQuery.data;

  const sesiByCalon = React.useMemo(() => {
    const m = new Map<number, WawancaraSesi>();
    (overview?.sesi || []).forEach((s) => m.set(s.calon_id, s));
    return m;
  }, [overview?.sesi]);

  const activeCalon = React.useMemo(
    () =>
      activeCalonId != null
        ? (overview?.calon || []).find((c) => c.id === activeCalonId) || null
        : null,
    [overview?.calon, activeCalonId],
  );

  const activeSesi = React.useMemo(() => {
    if (activeSesiId != null) {
      const byId = (overview?.sesi || []).find((s) => s.id === activeSesiId);
      if (byId) return byId;
    }
    if (activeCalonId != null) {
      return sesiByCalon.get(activeCalonId) || null;
    }
    return null;
  }, [overview?.sesi, activeSesiId, activeCalonId, sesiByCalon]);

  const sesiDetailQuery = useQuery({
    queryKey: ["wawancara-sesi-detail", activeSesi?.id ?? 0],
    queryFn: () => fetchWawancaraSesiDetail(activeSesi!.id),
    enabled: Boolean(activeCalonId && activeSesi?.id),
  });

  // Resolve deep-link (/wawancara/sesi/:id atau /wawancara/hasil/:slug) saat overview dimuat
  const deepLinkBootedKeyRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!overview) return;
    if (routeCalonId > 0) {
      const key = `sesi:${routeCalonId}`;
      if (deepLinkBootedKeyRef.current === key) return;
      deepLinkBootedKeyRef.current = key;
      const hit = overview.calon.find((c) => c.id === routeCalonId);
      if (hit) {
        void openCalonSesi(
          hit,
          routeSesiModeRaw ? parseSesiMode(routeSesiModeRaw, "atur") : undefined,
          routeSoalIndex,
        );
      } else {
        setActiveCalonId(null);
      }
      return;
    }
    if (routeHasilSlug) {
      const key = `hasil:${routeHasilSlug}`;
      if (deepLinkBootedKeyRef.current === key) return;
      deepLinkBootedKeyRef.current = key;
      const targetSlug = slugNama(routeHasilSlug);
      const hit = overview.calon.find(
        (c) =>
          slugNama(c.nama) === targetSlug ||
          slugNama(c.nama).includes(targetSlug),
      );
      if (hit) {
        setActiveTab("hasil");
        setSelectedHasilCalonId(hit.id);
      }
    } else {
      deepLinkBootedKeyRef.current = "";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview, routeCalonId, routeHasilSlug]);

  async function refreshOverview() {
    await queryClient.invalidateQueries({
      queryKey: ["wawancara-overview", angkatanAktif],
    });
  }

  function hubPathFor(tab: WawancaraHubTab): string {
    if (tab === "hasil") return "/wawancara/hasil";
    if (tab === "pertanyaan") return "/wawancara/pertanyaan";
    return "/wawancara";
  }

  function updateHubTab(next: WawancaraHubTab) {
    if (next !== activeTab) {
      setHubTabSwitched(true);
    }
    setActiveTab(next);
    setActiveCalonId(null);
    setActiveSesiId(null);
    if (next !== "hasil") setSelectedHasilCalonId(null);
    const dest = hubPathFor(next);
    if (location.pathname !== dest || location.search) {
      navigate(dest, { replace: true });
    }
  }

  async function openCalonSesi(
    calon: WawancaraCalon,
    forcedMode?: WawancaraSesiMode,
    forcedStep = 0,
  ) {
    if (openingSesi) return;
    setOpeningSesi(true);
    const prevPath = location.pathname;
    const sInit = sesiByCalon.get(calon.id) || null;
    const nextMode: WawancaraSesiMode =
      forcedMode ?? (sInit?.status === "selesai" ? "hasil" : "atur");
    const dest = buildWawancaraSesiUrl(calon.id, nextMode, forcedStep);
    if (prevPath !== dest) {
      navigate(dest, { replace: true });
    }
    try {
      let sid = sInit?.id || null;
      if (!sid) {
        sid = await pastikanSesi(userId, calon.id);
        await refreshOverview();
      }
      if (sid) {
        void pastikanUrutanSesi(userId, sid).catch(() => {});
      }
      deepLinkBootedKeyRef.current = `sesi:${calon.id}`;
      setActiveCalonId(calon.id);
      setActiveSesiId(sid);
      setSesiInitMode(nextMode);
      setSesiInitStep(forcedStep);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuka sesi wawancara.");
      if (prevPath !== dest) navigate(prevPath, { replace: true });
    } finally {
      setOpeningSesi(false);
    }
  }

  function closeSesiToDaftar() {
    deepLinkBootedKeyRef.current = "";
    const dest = hubPathFor(activeTab);
    if (location.pathname !== dest || location.search) {
      navigate(dest, { replace: true });
    } else {
      setActiveCalonId(null);
      setActiveSesiId(null);
    }
    void refreshOverview();
  }

  function openCalonHasilView(calon: WawancaraCalon) {
    const slug = slugNama(calon.nama);
    deepLinkBootedKeyRef.current = `hasil:${slug}`;
    setActiveCalonId(null);
    setActiveSesiId(null);
    setActiveTab("hasil");
    setSelectedHasilCalonId(calon.id);
    navigate(`/wawancara/hasil/${encodeURIComponent(slug)}`, { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ================= MUTATION HANDLERS =================

  async function handleSaveCalon(values: CalonFormValues) {
    if (!butuh("wawancara")) return;
    setSavingCalon(true);
    try {
      let calonId = values.id;
      if (calonId) {
        await ubahCalon({
          userId,
          id: calonId,
          nama: values.nama,
          kelas: values.kelas,
          keterangan: values.keterangan,
          tanggal: values.tanggal || null,
        });
        void aktivitasCatat("edit_calon", "wawancara", values.nama, user);
      } else {
        calonId = await tambahCalon({
          userId,
          nama: values.nama,
          kelas: values.kelas,
          keterangan: values.keterangan,
          tanggal: values.tanggal || null,
          angkatanId: angkatanAktif,
        });
        void aktivitasCatat("tambah_calon", "wawancara", values.nama, user);
      }

      if (values.pewawancaraIds.length > 0 && calonId) {
        try {
          const sid = await pastikanSesi(userId, calonId);
          await simpanPetugasSesi(userId, sid, values.pewawancaraIds);
        } catch (errPew) {
          toast.error(
            `Calon tersimpan, tapi pewawancara gagal: ${errPew instanceof Error ? errPew.message : String(errPew)}`,
          );
        }
      }

      toast.success(values.id ? "Data calon diperbarui." : "Calon baru ditambahkan.");
      setCalonSheetOpen(false);
      setEditingCalon(null);
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan calon.");
    } finally {
      setSavingCalon(false);
    }
  }

  async function handleDeleteCalonConfirm(c: WawancaraCalon) {
    if (!butuh("wawancara")) return;
    try {
      await hapusCalon(userId, c.id);
      void aktivitasCatat("hapus_calon", "wawancara", c.nama, user);
      toast.success(`Calon "${c.nama}" dihapus.`);
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus calon.");
    }
  }

  async function handleSaveHasil(params: {
    calonId: number;
    hasil: WawancaraHasilStatus;
    diumumkan: boolean;
    kakasuhList: string[];
  }) {
    if (!butuh("wawancara")) return;
    setSavingHasil(true);
    try {
      await simpanHasilCalon({
        userId,
        calonId: params.calonId,
        hasil: params.hasil,
        catatan: "",
        diumumkan: params.diumumkan,
        kakasuhList: params.kakasuhList,
      });
      const target = overview?.calon.find((x) => x.id === params.calonId);
      void aktivitasCatat(
        "simpan_hasil",
        "wawancara",
        `${target?.nama || `#${params.calonId}`} -> ${params.hasil || "belum"}`,
        user,
      );
      toast.success("Hasil wawancara disimpan.");
      setHasilSheetCalon(null);
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan hasil.");
    } finally {
      setSavingHasil(false);
    }
  }

  async function handleBulkPublish(publish: boolean) {
    if (!butuh("wawancara") || !overview) return;
    const targets = overview.calon.filter((c) =>
      publish ? Boolean(c.hasil) && !c.hasil_diumumkan : c.hasil_diumumkan,
    );
    if (targets.length === 0) return;

    let ok = 0;
    for (const c of targets) {
      try {
        await simpanHasilCalon({
          userId,
          calonId: c.id,
          hasil: c.hasil,
          catatan: c.hasil_catatan,
          diumumkan: publish,
          kakasuhList: parseKakasuhList(c.hasil_kakasuh),
        });
        ok++;
      } catch {
        // lanjut sisanya
      }
    }
    void aktivitasCatat(
      publish ? "umumkan_massal" : "tarik_pengumuman_massal",
      "wawancara",
      `${ok} calon`,
      user,
    );
    toast.success(
      publish
        ? `${ok} hasil wawancara berhasil diumumkan ke publik!`
        : `${ok} pengumuman dikembalikan menjadi Private.`,
    );
    await refreshOverview();
  }

  async function handleSaveTemplate(tplLanjut: string, tplGagal: string) {
    if (!butuh("wawancara")) return;
    setSavingTemplate(true);
    try {
      await simpanTemplateHasil(userId, tplLanjut, tplGagal);
      void aktivitasCatat("edit_template_hasil", "wawancara", "Template surat diperbarui", user);
      toast.success("Template surat hasil disimpan.");
      setTemplateSheetOpen(false);
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan template.");
    } finally {
      setSavingTemplate(false);
    }
  }

  // Bank Pertanyaan handlers
  async function handleBankAddOne(teks: string) {
    if (!butuh("wawancara")) return;
    setBankBusy(true);
    try {
      const nextUrutan =
        ((overview?.pertanyaan || [])
          .filter((p) => !p.parent_id)
          .reduce((m, p) => Math.max(m, p.urutan || 0), 0) || 0) + 10;
      await simpanPertanyaanMaster({
        userId,
        teks,
        urutan: nextUrutan,
        angkatanId: angkatanAktif,
      });
      toast.success("Pertanyaan utama ditambahkan.");
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah pertanyaan.");
    } finally {
      setBankBusy(false);
    }
  }

  async function handleBankAddBulk(lines: string[]) {
    if (!butuh("wawancara")) return;
    setBankBusy(true);
    try {
      let urut =
        ((overview?.pertanyaan || [])
          .filter((p) => !p.parent_id)
          .reduce((m, p) => Math.max(m, p.urutan || 0), 0) || 0) + 10;
      let ok = 0;
      for (const teks of lines) {
        await simpanPertanyaanMaster({
          userId,
          teks,
          urutan: urut,
          angkatanId: angkatanAktif,
        });
        urut += 10;
        ok++;
      }
      toast.success(`${ok} pertanyaan master berhasil ditambahkan!`);
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sebagian pertanyaan gagal disimpan.");
    } finally {
      setBankBusy(false);
    }
  }

  async function handleBankUpdate(item: WawancaraPertanyaan, teksBaru: string) {
    if (!butuh("wawancara")) return;
    setBankBusy(true);
    try {
      await simpanPertanyaanMaster({
        userId,
        id: item.id,
        teks: teksBaru,
        parentId: item.parent_id,
        urutan: item.urutan,
        aktif: item.aktif,
        angkatanId: angkatanAktif,
      });
      toast.success("Pertanyaan diperbarui.");
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui pertanyaan.");
    } finally {
      setBankBusy(false);
    }
  }

  async function handleBankReorder(ordered: WawancaraPertanyaan[]) {
    if (!butuh("wawancara")) return;
    setBankBusy(true);
    try {
      await Promise.all(
        ordered.map((p, idx) =>
          simpanPertanyaanMaster({
            userId,
            id: p.id,
            teks: p.teks,
            parentId: p.parent_id,
            urutan: (idx + 1) * 10,
            aktif: p.aktif,
            angkatanId: angkatanAktif,
          }),
        ),
      );
      toast.success("Urutan bank pertanyaan diperbarui.");
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah urutan.");
    } finally {
      setBankBusy(false);
    }
  }

  async function handleBankTogglePenting(item: WawancaraPertanyaan) {
    if (!butuh("wawancara")) return;
    setBankBusy(true);
    try {
      await togglePentingPertanyaan(userId, item.id, !item.penting);
      toast.success(
        item.penting ? "Tanda penting dicabut." : "Ditandai sebagai paling penting.",
      );
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah tanda penting.");
    } finally {
      setBankBusy(false);
    }
  }

  async function handleBankDelete(item: WawancaraPertanyaan) {
    if (!butuh("wawancara")) return;
    setBankBusy(true);
    try {
      await hapusPertanyaanMaster(userId, item.id);
      toast.success("Pertanyaan master dihapus.");
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus pertanyaan.");
    } finally {
      setBankBusy(false);
    }
  }

  async function handleCopyFromAngkatan(dariId: number) {
    if (!butuh("wawancara")) return;
    setBankBusy(true);
    try {
      const res = await salinPertanyaanAngkatan(userId, dariId, angkatanAktif);
      toast.success(
        res.disalin > 0
          ? `${res.disalin} pertanyaan disalin${res.dilewati ? ` (${res.dilewati} sudah ada, dilewati)` : ""}.`
          : "Semua pertanyaan dari angkatan tersebut sudah ada di sini.",
      );
      await refreshOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyalin pertanyaan.");
    } finally {
      setBankBusy(false);
    }
  }

  // ================= LOADING / ERROR STATES =================
  if (invalidRouteParam) {
    return <NotFoundPage embedded />;
  }

  if (overviewQuery.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--red)]" />
        <p className="text-xs font-bold text-[var(--gray)]">
          Memuat data wawancara calon OSIS...
        </p>
      </div>
    );
  }

  if (overviewQuery.isError || !overview) {
    const missing = isMissingWawancaraError(overviewQuery.error);
    return (
      <div className="mx-auto max-w-xl rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-8 text-center shadow-[5px_5px_0_var(--sh)] space-y-3">
        <Database className="mx-auto h-10 w-10 text-[var(--red)]" />
        <h2 className="text-lg font-black text-[var(--ink)]">
          {missing ? "Tabel Wawancara Belum Aktif" : "Gagal Memuat Wawancara"}
        </h2>
        <p className="text-xs font-semibold text-[var(--gray)]">
          {missing
            ? "Jalankan migrasi SQL wawancara terlebih dahulu di Supabase, lalu muat ulang."
            : overviewQuery.error instanceof Error
              ? overviewQuery.error.message
              : "Terjadi kesalahan jaringan saat memuat data."}
        </p>
        <Button type="button" onClick={() => void overviewQuery.refetch()}>
          <RefreshCw className="h-4 w-4" />
          <span>Muat Ulang</span>
        </Button>
      </div>
    );
  }

  const totalPertanyaanUtama = overview.pertanyaan.filter(
    (p) => !p.parent_id && p.aktif !== false,
  ).length;
  const totalDiumumkan = overview.calon.filter((c) => c.hasil_diumumkan).length;

  // ================= RENDER: WORKSPACE SESI CALON =================
  if (activeCalonId != null && activeCalon) {
    if (openingSesi || !activeSesi || sesiDetailQuery.isLoading || !sesiDetailQuery.data) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--red)]" />
          <p className="text-xs font-bold text-[var(--gray)]">
            Membuka sesi wawancara {activeCalon.nama}...
          </p>
        </div>
      );
    }

    return (
      <>
        <WawancaraSesiView
          key={`${activeSesi.id}-${sesiInitMode}`}
          userId={userId}
          userNama={userNama}
          isSuper={isSuper}
          canManage={canManage}
          calon={activeCalon}
          sesi={activeSesi}
          pertanyaanMaster={overview.pertanyaan}
          petugasAll={overview.petugas}
          seniorList={overview.senior}
          detail={sesiDetailQuery.data}
          initialMode={sesiInitMode}
          initialStepIndex={sesiInitStep}
          onModeChange={(nextMode, step) => {
            const dest = buildWawancaraSesiUrl(activeCalon.id, nextMode, step);
            if (location.pathname !== dest || location.search) {
              navigate(dest, { replace: true });
            }
          }}
          onReloadSesi={async () => {
            await Promise.all([
              refreshOverview(),
              queryClient.invalidateQueries({
                queryKey: ["wawancara-sesi-detail", activeSesi.id],
              }),
            ]);
          }}
          onOpenHasilCalon={() => openCalonHasilView(activeCalon)}
          onBack={closeSesiToDaftar}
          onLogAktivitas={(aksi, det) => {
            void aktivitasCatat(aksi, "wawancara", det, user);
          }}
        />

        <WawancaraHasilSheet
          open={Boolean(hasilSheetCalon)}
          onOpenChange={(o) => {
            if (!o) setHasilSheetCalon(null);
          }}
          calon={hasilSheetCalon}
          pengurusAktif={overview.pengurusAktif}
          templates={overview.templates}
          saving={savingHasil}
          onSave={handleSaveHasil}
        />
      </>
    );
  }

  // ================= RENDER: HUB WAWANCARA (3 TAB) =================
  const selectedHasilCalon =
    selectedHasilCalonId != null
      ? overview.calon.find((c) => c.id === selectedHasilCalonId) || null
      : null;

  const editingCalonPewIds = editingCalon
    ? getPetugasIdsForSesi(sesiByCalon.get(editingCalon.id), overview.petugas)
    : [];

  return (
    <div className="space-y-4">
      <OsisHero
        icon={activeTab === "hasil" ? FileBarChart : MessagesSquare}
        iconTone={activeTab === "hasil" ? "green" : activeTab === "pertanyaan" ? "purple" : "red"}
        kicker="Rekrutmen & Seleksi Calon OSIS"
        title={
          activeTab === "hasil"
            ? "HASIL & PENGUMUMAN WAWANCARA"
            : activeTab === "pertanyaan"
              ? "BANK PERTANYAAN WAWANCARA"
              : "WAWANCARA CALON OSIS"
        }
        subtitle={
          activeTab === "hasil"
            ? "Tentukan keputusan LANJUT / GAGAL, pasangkan kakak asuh, edit surat pengumuman, dan publikasikan ke situs publik."
            : activeTab === "pertanyaan"
              ? "Atur daftar pertanyaan utama angkatan ini, tandai pertanyaan terpenting, atau salin dari angkatan sebelumnya."
              : "Catat sesi wawancara secara kolaboratif bareng pewawancara lain — autosave real-time, turunan khusus calon, spontan, dan dokumentasi R2."
        }
      />

      {/* 3 Tab Navigasi Utama Wawancara (menggantikan tab Ringkasan / Statistik) */}
      <div
        ref={hubTabsRef}
        role="tablist"
        aria-label="Navigasi modul wawancara"
        className="relative flex flex-wrap items-center gap-1.5 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-1.5 shadow-[3.5px_3.5px_0_var(--sh)]"
      >
        <span
          ref={hubGliderRef}
          className="osis-tab-glider is-flex"
          style={{ opacity: 0 }}
          aria-hidden="true"
        />
        {(
          [
            {
              id: "calon" as const,
              label: "Daftar Calon & Sesi",
              icon: Users,
              badge: overview.calon.length,
            },
            {
              id: "hasil" as const,
              label: "Hasil & Pengumuman",
              icon: FileBarChart,
              badge: `${totalDiumumkan}/${overview.calon.length}`,
            },
            {
              id: "pertanyaan" as const,
              label: "Bank Pertanyaan",
              icon: ListChecks,
              badge: totalPertanyaanUtama,
            },
          ]
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => updateHubTab(t.id)}
              className={cn(
                "relative z-10 inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-[11px] border-2 border-transparent px-3 py-2 text-xs sm:text-[13px] font-black transition-colors cursor-pointer",
                active
                  ? "text-[var(--on-yellow)]"
                  : "text-[var(--gray)] hover:text-[var(--ink)]",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={2.4} />
              <span className="truncate">{t.label}</span>
              <span
                className={cn(
                  "tabular shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-black leading-none",
                  active
                    ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)]"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]",
                )}
              >
                {t.badge}
              </span>
            </button>
          );
        })}
      </div>

      <div
        key={activeTab}
        ref={hubTabContentRef}
        className={cn(
          "osis-page-stagger min-w-0",
          hubTabSwitched && "is-enter",
        )}
      >
        {activeTab === "calon" && (
          <WawancaraCalonListTab
            userId={userId}
            canManage={canManage}
            calon={overview.calon}
            sesiByCalon={sesiByCalon}
            petugas={overview.petugas}
            senior={overview.senior}
            totalPertanyaanUtama={totalPertanyaanUtama}
            progressBySesi={overview.progressBySesi}
            onOpenSesi={(c) => void openCalonSesi(c)}
            onOpenCalonHasil={(c) => openCalonHasilView(c)}
            onAddCalon={() => {
              setEditingCalon(null);
              setCalonSheetOpen(true);
            }}
            onEditCalon={(c) => {
              setEditingCalon(c);
              setCalonSheetOpen(true);
            }}
            onDeleteCalon={(c) => setDeleteCalonTarget(c)}
            onJumpTab={(t) => updateHubTab(t)}
          />
        )}

        {activeTab === "hasil" && (
          <WawancaraHasilTab
            canManage={canManage}
            calon={overview.calon}
            sesiByCalon={sesiByCalon}
            petugas={overview.petugas}
            senior={overview.senior}
            pengurusAktif={overview.pengurusAktif}
            pengurusSemua={overview.pengurusSemua}
            templates={overview.templates}
            selectedCalon={selectedHasilCalon}
            onSelectCalon={(c) => {
              setSelectedHasilCalonId(c ? c.id : null);
              if (c) {
                const slug = slugNama(c.nama);
                deepLinkBootedKeyRef.current = `hasil:${slug}`;
                navigate(`/wawancara/hasil/${encodeURIComponent(slug)}`, {
                  replace: true,
                });
              } else {
                deepLinkBootedKeyRef.current = "";
                navigate("/wawancara/hasil", { replace: true });
              }
            }}
            onEditHasil={(c) => setHasilSheetCalon(c)}
            onOpenTemplate={() => setTemplateSheetOpen(true)}
            onOpenSesi={(c) => void openCalonSesi(c)}
            onBulkPublish={handleBulkPublish}
            onJumpToCalonTab={() => updateHubTab("calon")}
          />
        )}

        {activeTab === "pertanyaan" && (
          <WawancaraBankTab
            pertanyaan={overview.pertanyaan}
            canManage={canManage}
            angkatanList={angkatanList}
            angkatanAktif={angkatanAktif}
            busy={bankBusy}
            onAddOne={handleBankAddOne}
            onAddBulk={handleBankAddBulk}
            onUpdateText={handleBankUpdate}
            onReorder={handleBankReorder}
            onTogglePenting={handleBankTogglePenting}
            onDelete={handleBankDelete}
            onCopyFromAngkatan={handleCopyFromAngkatan}
          />
        )}
      </div>

      {/* Floating Action Button (khusus pemegang hak wawancara) */}
      {canManage && (
        <OsisFab
          actions={[
            {
              id: "tambah-calon",
              label: "Tambah Calon",
              icon: UserPlus,
              primary: true,
              onClick: () => {
                setEditingCalon(null);
                setCalonSheetOpen(true);
              },
            },
            {
              id: "template-hasil",
              label: "Template Surat",
              icon: FilePenLine,
              onClick: () => setTemplateSheetOpen(true),
            },
            {
              id: "bank-tanya",
              label: "Bank Pertanyaan",
              icon: ListChecks,
              onClick: () => updateHubTab("pertanyaan"),
            },
          ]}
        />
      )}

      {/* Sheets & Dialogs */}
      <WawancaraCalonSheet
        open={calonSheetOpen}
        onOpenChange={(o) => {
          setCalonSheetOpen(o);
          if (!o) setEditingCalon(null);
        }}
        editingCalon={editingCalon}
        initialPewawancaraIds={editingCalonPewIds}
        seniorList={overview.senior}
        saving={savingCalon}
        onSubmit={handleSaveCalon}
      />

      <WawancaraHasilSheet
        open={Boolean(hasilSheetCalon)}
        onOpenChange={(o) => {
          if (!o) setHasilSheetCalon(null);
        }}
        calon={hasilSheetCalon}
        pengurusAktif={overview.pengurusAktif}
        templates={overview.templates}
        saving={savingHasil}
        onSave={handleSaveHasil}
      />

      <WawancaraTemplateSheet
        open={templateSheetOpen}
        onOpenChange={setTemplateSheetOpen}
        templates={overview.templates}
        saving={savingTemplate}
        onSave={handleSaveTemplate}
      />

      <ConfirmDialog
        open={Boolean(deleteCalonTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteCalonTarget(null);
        }}
        title="Hapus Calon Wawancara?"
        description={
          deleteCalonTarget
            ? `Hapus "${deleteCalonTarget.nama}" beserta sesi, seluruh jawaban, turunan, dan dokumentasinya?`
            : ""
        }
        confirmLabel="Hapus Permanen"
        variant="destructive"
        onConfirm={() => {
          const target = deleteCalonTarget;
          setDeleteCalonTarget(null);
          if (target) void handleDeleteCalonConfirm(target);
        }}
      />
    </div>
  );
}
