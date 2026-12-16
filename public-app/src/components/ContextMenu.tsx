import * as React from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteEdit } from "@/contexts/SiteEditContext";
import { APP_CONFIG } from "@/lib/config";

interface CtxMenuItem {
  type?: "item" | "sep";
  label?: string;
  icon?: string;
  shortcut?: string;
  danger?: boolean;
  active?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

const NATIVE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT", "OPTION", "VIDEO", "AUDIO", "CANVAS"]);

function copyToClipboard(text: string, label: string) {
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard
      .writeText(text)
      .then(() => toast.success(label))
      .catch(() => toast.error("Gagal menyalin"));
    return;
  }
  toast.error("Clipboard tidak tersedia");
}

async function downloadImage(url: string) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = url.split("/").pop()?.split("?")[0] || "gambar-osis.jpg";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function ContextMenu({
  onOpenInstall,
  canInstall,
}: {
  onOpenInstall?: () => void;
  canInstall?: boolean;
}) {
  const navigate = useNavigate();
  const { user, isOsis, isSuper, logout } = useAuth();
  const { editMode, setEditMode } = useSiteEdit();

  const [menu, setMenu] = React.useState<{
    x: number;
    y: number;
    items: CtxMenuItem[];
  } | null>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const buildItems = React.useCallback(
    (target: HTMLElement | null): CtxMenuItem[] => {
      const items: CtxMenuItem[] = [];
      const sel = window.getSelection?.()?.toString().trim() || "";
      if (sel) {
        items.push({
          label: "Salin teks",
          icon: "fa-regular fa-copy",
          shortcut: "Ctrl+C",
          onSelect: () => copyToClipboard(sel, "Teks disalin!"),
        });
        items.push({ type: "sep" });
      }

      const link = target?.closest<HTMLAnchorElement>("a[href]") || null;
      const img =
        target?.closest<HTMLImageElement>("img") ||
        target?.closest(".media-muat")?.querySelector<HTMLImageElement>("img") ||
        null;

      if (link || img) {
        if (link) {
          const href = link.getAttribute("href") || "";
          if (href.startsWith("mailto:")) {
            const addr = href.slice(7);
            items.push({
              label: "Kirim email",
              icon: "fa-solid fa-envelope",
              onSelect: () => {
                window.location.href = href;
              },
            });
            items.push({
              label: "Salin alamat email",
              icon: "fa-regular fa-copy",
              onSelect: () => copyToClipboard(addr, "Alamat email disalin!"),
            });
          } else if (href.startsWith("tel:")) {
            const tel = href.slice(4);
            items.push({
              label: "Hubungi nomor",
              icon: "fa-solid fa-phone",
              onSelect: () => {
                window.location.href = href;
              },
            });
            items.push({
              label: "Salin nomor telepon",
              icon: "fa-regular fa-copy",
              onSelect: () => copyToClipboard(tel, "Nomor disalin!"),
            });
          } else if (href && href !== "#") {
            const abs = link.href;
            items.push({
              label: "Buka di tab baru",
              icon: "fa-solid fa-arrow-up-right-from-square",
              onSelect: () => window.open(abs, "_blank", "noopener,noreferrer"),
            });
            items.push({
              label: "Salin alamat tautan",
              icon: "fa-solid fa-link",
              onSelect: () => copyToClipboard(abs, "Tautan disalin!"),
            });
          }
        }

        if (img) {
          const videoSrc = img.dataset.videoSrc || "";
          const fullSrc = img.dataset.full || img.currentSrc || img.src || "";
          if (videoSrc) {
            items.push({
              label: "Buka video di tab baru",
              icon: "fa-solid fa-play",
              onSelect: () => window.open(videoSrc, "_blank", "noopener,noreferrer"),
            });
            items.push({
              label: "Salin URL video",
              icon: "fa-solid fa-link",
              onSelect: () => copyToClipboard(videoSrc, "URL video disalin!"),
            });
          } else if (fullSrc && !fullSrc.startsWith("data:image/svg")) {
            items.push({
              label: "Buka gambar di tab baru",
              icon: "fa-solid fa-image",
              onSelect: () => window.open(fullSrc, "_blank", "noopener,noreferrer"),
            });
            items.push({
              label: "Unduh gambar",
              icon: "fa-solid fa-download",
              onSelect: () => void downloadImage(fullSrc),
            });
            if (!fullSrc.startsWith("data:")) {
              items.push({
                label: "Salin URL gambar",
                icon: "fa-solid fa-link",
                onSelect: () => copyToClipboard(fullSrc, "URL gambar disalin!"),
              });
            }
          }
        }
        return items;
      }

      // General page actions
      items.push(
        {
          label: "Kembali",
          icon: "fa-solid fa-arrow-left",
          shortcut: "Alt+←",
          disabled: window.history.length <= 1,
          onSelect: () => window.history.back(),
        },
        {
          label: "Maju",
          icon: "fa-solid fa-arrow-right",
          shortcut: "Alt+→",
          onSelect: () => window.history.forward(),
        },
        {
          label: "Muat ulang",
          icon: "fa-solid fa-rotate-right",
          shortcut: "Ctrl+R",
          onSelect: () => window.location.reload(),
        },
      );
      if (window.scrollY > 160) {
        items.push({
          label: "Ke atas",
          icon: "fa-solid fa-arrow-up",
          onSelect: () => window.scrollTo({ top: 0, behavior: "smooth" }),
        });
      }
      items.push({
        label: "Salin tautan",
        icon: "fa-solid fa-link",
        onSelect: () => copyToClipboard(window.location.href, "Tautan halaman disalin!"),
      });

      items.push({ type: "sep" });

      if (isOsis) {
        items.push({
          label: "Portal Internal OSIS",
          icon: "fa-solid fa-grip",
          onSelect: () => window.open(APP_CONFIG.INTERNAL_APP_URL, "_blank", "noopener,noreferrer"),
        });
      }
      if (isSuper) {
        items.push({
          label: editMode ? "Matikan Edit Situs" : "Mode Edit Situs",
          icon: "fa-solid fa-pen",
          active: editMode,
          onSelect: () => setEditMode(!editMode),
        });
      }
      if (canInstall && onOpenInstall) {
        items.push({
          label: "Install App",
          icon: "fa-solid fa-download",
          onSelect: onOpenInstall,
        });
      }
      if (!user) {
        items.push({
          label: "Masuk",
          icon: "fa-solid fa-right-to-bracket",
          onSelect: () => navigate("/login"),
        });
      } else {
        if (isOsis) {
          items.push({
            label: "Profil Saya",
            icon: "fa-solid fa-id-card",
            onSelect: () =>
              window.open(`${APP_CONFIG.INTERNAL_APP_URL}/profil`, "_blank", "noopener,noreferrer"),
          });
        }
        items.push({
          label: "Keluar",
          icon: "fa-solid fa-arrow-right-from-bracket",
          danger: true,
          onSelect: () => {
            if (window.confirm("Yakin mau logout?")) {
              void logout().then(() => toast.success("Berhasil keluar."));
            }
          },
        });
      }
      return items;
    },
    [user, isOsis, isSuper, editMode, setEditMode, canInstall, onOpenInstall, navigate, logout],
  );

  React.useEffect(() => {
    const onContext = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (
        NATIVE_TAGS.has(t.tagName) ||
        t.isContentEditable ||
        t.closest("[contenteditable='true'], .ctx")
      ) {
        return;
      }
      e.preventDefault();
      const items = buildItems(t);
      if (items.length === 0) return;
      setMenu({ x: e.clientX, y: e.clientY, items });
    };

    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };

    document.addEventListener("contextmenu", onContext);
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("contextmenu", onContext);
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [buildItems]);

  // Adjust position so menu never clips outside viewport
  const [pos, setPos] = React.useState<{ left: number; top: number }>({ left: 0, top: 0 });
  React.useLayoutEffect(() => {
    if (!menu) return;
    const el = menuRef.current;
    const w = el?.offsetWidth || 220;
    const h = el?.offsetHeight || 240;
    const left = Math.max(8, Math.min(menu.x, window.innerWidth - w - 8));
    const top = Math.max(8, Math.min(menu.y, window.innerHeight - h - 8));
    setPos({ left, top });
  }, [menu]);

  if (!menu) return null;

  return (
    <div
      ref={menuRef}
      className="ctx buka"
      role="menu"
      style={{ position: "fixed", left: pos.left, top: pos.top, zIndex: 9998 }}
      onClick={(e) => e.stopPropagation()}
    >
      {menu.items.map((it, idx) =>
        it.type === "sep" ? (
          <div key={`sep-${idx}`} className="ctx-sep" />
        ) : (
          <button
            key={`${it.label}-${idx}`}
            type="button"
            role="menuitem"
            disabled={it.disabled}
            className={`ctx-item${it.danger ? " bahaya" : ""}${it.active ? " aktif" : ""}`}
            onClick={() => {
              setMenu(null);
              it.onSelect?.();
            }}
          >
            {it.icon && <i className={it.icon} />}
            <span style={{ flex: 1, textAlign: "left" }}>{it.label}</span>
            {it.shortcut && <kbd className="ctx-kbd">{it.shortcut}</kbd>}
          </button>
        ),
      )}
    </div>
  );
}
