import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { extDariFile, getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekOk, supabase } from "@/lib/supabase";

const LOGO_CACHE_KEY = "osis_logo1_data_v1";

export const FOTO_DEFAULT: Record<string, string> = {
  logo1: "web/logo1.png",
  bg: "web/bg.png",
  pembina: "web/pembina.jpg",
};

interface SiteEditContextValue {
  editMode: boolean;
  setEditMode: (on: boolean) => void;
  texts: Record<string, string>;
  photos: Record<string, string>;
  getText: (key: string, fallback: string) => string;
  getWebFotoUrl: (key: string) => string;
  saveText: (key: string, value: string) => Promise<void>;
  uploadWebFoto: (key: string, file: File) => Promise<void>;
  pickWebFoto: (key: string) => void;
}

const SiteEditContext = React.createContext<SiteEditContextValue | null>(null);

function readCachedLogo(): string {
  try {
    const raw = localStorage.getItem(LOGO_CACHE_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { u?: string; d?: string } | null;
    return parsed?.d?.startsWith("data:image/") ? parsed.d : "";
  } catch {
    return "";
  }
}

function warmLogoDataUrl(url: string) {
  if (!url) return;
  // Hanya hangatkan cache canvas di origin produksi agar tidak memicu CORS error di localhost/preview
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  if (!host.endsWith("osistarpanone.my.id")) return;
  try {
    const raw = localStorage.getItem(LOGO_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { u?: string; d?: string } | null;
      if (parsed?.u === url && parsed?.d?.startsWith("data:image/")) return;
    }
  } catch {
    // ignore
  }
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    try {
      const h = 96;
      const w = Math.max(1, Math.round((img.naturalWidth / Math.max(1, img.naturalHeight)) * h));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = c.toDataURL("image/webp", 0.9);
      if (dataUrl.length < 60_000) {
        localStorage.setItem(LOGO_CACHE_KEY, JSON.stringify({ u: url, d: dataUrl }));
      }
    } catch {
      // ignore CORS/taint
    }
  };
  img.src = url;
}

export function SiteEditProvider({ children }: { children: React.ReactNode }) {
  const { user, isSuper } = useAuth();
  const queryClient = useQueryClient();
  const [editMode, setEditModeState] = React.useState(false);
  const [cachedLogo] = React.useState<string>(readCachedLogo);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const pendingPhotoKeyRef = React.useRef<string>("");

  const textsQuery = useQuery<Record<string, string>>({
    queryKey: ["site_content"],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_content").select("kunci, nilai");
      if (error) throw error;
      const map: Record<string, string> = {};
      for (const r of (data || []) as Array<{ kunci: string; nilai: string }>) {
        if (r.kunci) map[r.kunci] = r.nilai ?? "";
      }
      return map;
    },
    staleTime: 5 * 60_000,
  });

  const photosQuery = useQuery<Record<string, string>>({
    queryKey: ["web_foto"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("web_foto")
        .select("kunci, path")
        .order("kunci", { ascending: true });
      if (error) throw error;
      const map: Record<string, string> = { ...FOTO_DEFAULT };
      for (const r of (data || []) as Array<{ kunci: string; path: string }>) {
        if (r.kunci && r.path) map[r.kunci] = r.path;
      }
      return map;
    },
    staleTime: 5 * 60_000,
  });

  const texts = textsQuery.data || {};
  const photos = photosQuery.data || FOTO_DEFAULT;

  // Warm cache logo1 hanya setelah data web_foto terkonfirmasi
  React.useEffect(() => {
    if (!photosQuery.data) return;
    const logoPath = photosQuery.data.logo1 || FOTO_DEFAULT.logo1;
    warmLogoDataUrl(getFoto(logoPath));
  }, [photosQuery.data]);

  // Sinkron class body.edit-mode
  React.useEffect(() => {
    const aktif = editMode && isSuper;
    document.body.classList.toggle("edit-mode", aktif);
    return () => {
      document.body.classList.remove("edit-mode");
    };
  }, [editMode, isSuper]);

  // Reset editMode jika kehilangan status super
  React.useEffect(() => {
    if (!isSuper && editMode) setEditModeState(false);
  }, [isSuper, editMode]);

  const setEditMode = React.useCallback(
    (on: boolean) => {
      if (on && !isSuper) {
        toast.error("Hanya Super Admin yang dapat mengaktifkan Mode Edit Situs.");
        return;
      }
      setEditModeState(on);
    },
    [isSuper],
  );

  const getText = React.useCallback(
    (key: string, fallback: string) => {
      const v = texts[key];
      return v !== undefined && v !== "" ? v : fallback;
    },
    [texts],
  );

  const getWebFotoUrl = React.useCallback(
    (key: string) => {
      if (key === "logo1") {
        if (!photosQuery.data) return cachedLogo || "/logo.png";
        const p = photosQuery.data.logo1 || FOTO_DEFAULT.logo1;
        return p ? getFoto(p) : "/logo.png";
      }
      // Tunggu web_foto dari DB dulu agar tidak menembak 404 ke path fallback lama
      if (photosQuery.isLoading && !photosQuery.data) return "";
      const p = photos[key] || FOTO_DEFAULT[key] || "";
      return p ? getFoto(p) : "";
    },
    [photos, cachedLogo, photosQuery.data, photosQuery.isLoading],
  );

  const saveText = React.useCallback(
    async (key: string, value: string) => {
      if (!user || user.mode !== "osis") {
        toast.error("Login sebagai pengurus OSIS dulu.");
        return;
      }
      const { data, error } = await supabase.rpc("save_site_text", {
        p_user_id: user.id,
        p_key: key,
        p_value: value,
      });
      if (error) {
        toast.error(error.message || "Gagal menyimpan teks");
        throw error;
      }
      cekOk(data);
      queryClient.setQueryData<Record<string, string>>(["site_content"], (prev) => ({
        ...(prev || {}),
        [key]: value,
      }));
      toast.success("Teks situs disimpan!");
    },
    [user, queryClient],
  );

  const uploadWebFoto = React.useCallback(
    async (key: string, file: File) => {
      if (!user || user.mode !== "osis") {
        toast.error("Login sebagai pengurus OSIS dulu.");
        return;
      }
      const oldPath = photos[key];
      const ext = extDariFile(file, "jpg");
      const nextPath = `web/${key}-${Date.now()}.${ext}`;
      const tid = toast.loading(`Mengunggah foto ${key}...`);
      try {
        await uploadMediaR2(file, nextPath);
        const { data, error } = await supabase.rpc("simpan_web_foto", {
          p_user_id: user.id,
          p_kunci: key,
          p_path: nextPath,
        });
        if (error) throw error;
        cekOk(data);
        if (oldPath && oldPath !== nextPath && oldPath !== FOTO_DEFAULT[key]) {
          void hapusMediaR2(oldPath).catch(() => {});
        }
        queryClient.setQueryData<Record<string, string>>(["web_foto"], (prev) => ({
          ...(prev || FOTO_DEFAULT),
          [key]: nextPath,
        }));
        toast.success("Foto situs diperbarui!", { id: tid });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Gagal upload foto", { id: tid });
      }
    },
    [user, photos, queryClient],
  );

  const pickWebFoto = React.useCallback(
    (key: string) => {
      if (!isSuper) return;
      pendingPhotoKeyRef.current = key;
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
        fileInputRef.current.click();
      }
    },
    [isSuper],
  );

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    const key = pendingPhotoKeyRef.current;
    if (f && key) {
      void uploadWebFoto(key, f);
    }
  };

  const value = React.useMemo<SiteEditContextValue>(
    () => ({
      editMode: editMode && isSuper,
      setEditMode,
      texts,
      photos,
      getText,
      getWebFotoUrl,
      saveText,
      uploadWebFoto,
      pickWebFoto,
    }),
    [editMode, isSuper, setEditMode, texts, photos, getText, getWebFotoUrl, saveText, uploadWebFoto, pickWebFoto],
  );

  return (
    <SiteEditContext.Provider value={value}>
      {children}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={onFileChange}
      />
    </SiteEditContext.Provider>
  );
}

export function useSiteEdit(): SiteEditContextValue {
  const ctx = React.useContext(SiteEditContext);
  if (!ctx) throw new Error("useSiteEdit harus dipakai dalam SiteEditProvider");
  return ctx;
}

/** Komponen teks editable inline 1:1 dengan [data-edit-key] */
export function EditableText<T extends React.ElementType = "span">({
  as,
  editKey,
  fallback,
  allowHtml = false,
  className,
  style,
}: {
  as?: T;
  editKey: string;
  fallback: string;
  allowHtml?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { editMode, getText, saveText } = useSiteEdit();
  const Tag = (as || "span") as React.ElementType;
  const val = getText(editKey, fallback);

  const handleBlur = (e: React.FocusEvent<HTMLElement>) => {
    if (!editMode) return;
    const next = allowHtml
      ? (e.currentTarget.innerText || "").trim()
      : (e.currentTarget.textContent || "").trim();
    if (next && next !== val) {
      void saveText(editKey, next);
    }
  };

  if (allowHtml) {
    return (
      <Tag
        className={className}
        style={style}
        data-edit-key={editKey}
        data-edit-html="true"
        contentEditable={editMode}
        suppressContentEditableWarning
        spellCheck={false}
        onBlur={handleBlur}
        dangerouslySetInnerHTML={{
          __html: val
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\n/g, "<br>"),
        }}
      />
    );
  }

  return (
    <Tag
      className={className}
      style={style}
      data-edit-key={editKey}
      contentEditable={editMode}
      suppressContentEditableWarning
      spellCheck={false}
      onBlur={handleBlur}
    >
      {val}
    </Tag>
  );
}
