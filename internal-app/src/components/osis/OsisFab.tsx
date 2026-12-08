import * as React from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Plus, X, type LucideIcon } from "lucide-react";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";

export interface OsisFabAction {
  id?: string;
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
  to?: string;
  href?: string;
  primary?: boolean;
  disabled?: boolean;
  hidden?: boolean;
}

interface OsisFabProps {
  actions: OsisFabAction[];
  /** Label tombol utama saat >1 aksi (default: "Aksi Cepat") */
  multiLabel?: string;
}

/**
 * Smart FAB + Speed-Dial 1:1 (paritas OsisFab di osis-sidebar.js & osis2.css):
 * - 0 aksi -> otomatis sembunyi
 * - 1 aksi -> tombol merah langsung jalan (pill di desktop, bulat 56px di mobile)
 * - >1 aksi -> tombol "Aksi Cepat" + badge angka kuning; diklik mekar Speed-Dial ke atas
 */
export function OsisFab({ actions, multiLabel = "Aksi Cepat" }: OsisFabProps) {
  const [open, setOpen] = React.useState(false);

  const activeItems = React.useMemo(() => {
    const visible = actions.filter((a) => !a.hidden && !a.disabled);
    // Pastikan aksi utama (primary) paling dekat ke jempol (urutan pertama di column-reverse)
    return [...visible].sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)));
  }, [actions]);

  // Tutup otomatis kalau jumlah aksi turun <= 1
  React.useEffect(() => {
    if (activeItems.length <= 1 && open) setOpen(false);
  }, [activeItems.length, open]);

  // Back HP & Escape nutup Speed-Dial
  useOverlayBackClose(open, () => setOpen(false));

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (activeItems.length === 0) return null;

  // Mode tunggal (1 aksi langsung eksekusi)
  if (activeItems.length === 1) {
    const item = activeItems[0];
    const Icon = item.icon;
    const inner = (
      <>
        <span className="osis-fab-ico">
          <Icon className="h-[18px] w-[18px] sm:h-[17px] sm:w-[17px]" strokeWidth={2.5} />
        </span>
        <span className="osis-fab-lbl">{item.label}</span>
      </>
    );

    return createPortal(
      <div className="osis-fab print:hidden">
        {item.to ? (
          <Link
            to={item.to}
            title={item.label}
            aria-label={item.label}
            className="osis-fab-main"
          >
            {inner}
          </Link>
        ) : item.href ? (
          <a
            href={item.href}
            target="_blank"
            rel="noreferrer"
            title={item.label}
            aria-label={item.label}
            className="osis-fab-main"
          >
            {inner}
          </a>
        ) : (
          <button
            type="button"
            onClick={item.onClick}
            title={item.label}
            aria-label={item.label}
            className="osis-fab-main"
          >
            {inner}
          </button>
        )}
      </div>,
      document.body,
    );
  }

  // Mode Speed-Dial (>1 aksi)
  const hasPrimary = activeItems.some((x) => x.primary);
  const ClosedIcon = hasPrimary ? Plus : activeItems[0].icon;
  const MainIcon = open ? X : ClosedIcon;
  const mainLabel = open ? "Tutup" : multiLabel;

  return createPortal(
    <>
      <div
        className={cn("osis-fab-bg print:hidden", open && "open")}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div className={cn("osis-fab print:hidden", open && "open")}>
        <div className="osis-fab-menu" role="menu" aria-hidden={!open}>
          {activeItems.map((it, idx) => {
            const ItemIcon = it.icon;
            const key = it.id || `${it.label}-${idx}`;
            const style: React.CSSProperties = {
              transitionDelay: open ? `${(idx * 0.03).toFixed(2)}s` : "0s",
            };
            const cls = cn("osis-fab-item", it.primary && "is-primary");
            const content = (
              <>
                <span className="osis-fab-item-ico">
                  <ItemIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
                <span className="truncate">{it.label}</span>
              </>
            );

            if (it.to) {
              return (
                <Link
                  key={key}
                  to={it.to}
                  role="menuitem"
                  style={style}
                  onClick={() => setOpen(false)}
                  className={cls}
                >
                  {content}
                </Link>
              );
            }
            if (it.href) {
              return (
                <a
                  key={key}
                  href={it.href}
                  target="_blank"
                  rel="noreferrer"
                  role="menuitem"
                  style={style}
                  onClick={() => setOpen(false)}
                  className={cls}
                >
                  {content}
                </a>
              );
            }
            return (
              <button
                key={key}
                type="button"
                role="menuitem"
                style={style}
                onClick={() => {
                  setOpen(false);
                  it.onClick?.();
                }}
                className={cls}
              >
                {content}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title={mainLabel}
          aria-label={mainLabel}
          aria-expanded={open}
          className="osis-fab-main"
        >
          <span className="osis-fab-ico">
            <MainIcon className="h-5 w-5" strokeWidth={2.6} />
          </span>
          <span className="osis-fab-lbl">{mainLabel}</span>
          <span className="osis-fab-cnt">{activeItems.length}</span>
        </button>
      </div>
    </>,
    document.body,
  );
}
