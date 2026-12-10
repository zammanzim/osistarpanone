import * as React from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import { ExternalLink, GripVertical, Pin, PinOff } from "lucide-react";
import { preloadRoute } from "@/lib/route-preload";
import type { ResolvedSidebarItem } from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";

interface SidebarFavoritesListProps {
  items: ResolvedSidebarItem[];
  onUnpin: (id: string, e: React.MouseEvent) => void;
  onReorder: (nextIds: string[]) => void;
}

interface FavDropTarget {
  targetId: string;
  position: "before" | "after";
}

interface FavDragVisual {
  item: ResolvedSidebarItem;
  x: number;
  y: number;
  width: number;
  offsetX: number;
  offsetY: number;
}

export function SidebarFavoritesList({
  items,
  onUnpin,
  onReorder,
}: SidebarFavoritesListProps) {
  const listRef = React.useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [dropTarget, setDropTarget] = React.useState<FavDropTarget | null>(null);
  const [ghost, setGhost] = React.useState<FavDragVisual | null>(null);

  const itemsRef = React.useRef(items);
  itemsRef.current = items;
  const onReorderRef = React.useRef(onReorder);
  onReorderRef.current = onReorder;
  const suppressClickUntilRef = React.useRef(0);

  const startDrag = React.useCallback(
    (
      e: React.PointerEvent,
      item: ResolvedSidebarItem,
      rowEl: HTMLElement,
      immediate: boolean,
    ) => {
      if (itemsRef.current.length < 2) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      const pid = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const rect = rowEl.getBoundingClientRect();
      const offsetX = startX - rect.left;
      const offsetY = startY - rect.top;
      const width = rect.width;

      let active = false;
      let latestTarget: FavDropTarget | null = null;

      const computeDrop = (clientY: number): FavDropTarget | null => {
        const container = listRef.current;
        if (!container) return null;
        const rows = Array.from(
          container.querySelectorAll<HTMLElement>("[data-fav-item-id]"),
        );
        let best: FavDropTarget | null = null;
        let bestDist = Infinity;
        for (const el of rows) {
          const id = el.dataset.favItemId;
          if (!id || id === item.id) continue;
          const r = el.getBoundingClientRect();
          const mid = r.top + r.height / 2;
          const dist = Math.abs(clientY - mid);
          if (dist < bestDist) {
            bestDist = dist;
            best = {
              targetId: id,
              position: clientY < mid ? "before" : "after",
            };
          }
        }
        return best;
      };

      const activate = (cx: number, cy: number) => {
        if (active) return;
        active = true;
        document.body.style.userSelect = "none";
        setDraggingId(item.id);
        setGhost({ item, x: cx, y: cy, width, offsetX, offsetY });
        latestTarget = computeDrop(cy);
        setDropTarget(latestTarget);
      };

      if (immediate) {
        e.preventDefault();
        activate(startX, startY);
      }

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        if (!active) {
          if (
            Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6
          ) {
            return;
          }
          activate(ev.clientX, ev.clientY);
        }
        if (ev.cancelable) ev.preventDefault();
        setGhost((prev) =>
          prev ? { ...prev, x: ev.clientX, y: ev.clientY } : prev,
        );
        const nextDrop = computeDrop(ev.clientY);
        latestTarget = nextDrop;
        setDropTarget((prev) =>
          prev?.targetId === nextDrop?.targetId &&
          prev?.position === nextDrop?.position
            ? prev
            : nextDrop,
        );
      };

      const finish = (ev: PointerEvent, cancelled: boolean) => {
        if (ev.pointerId !== pid) return;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        document.body.style.userSelect = "";

        if (active) {
          suppressClickUntilRef.current = performance.now() + 260;
          if (!cancelled && latestTarget) {
            const currentIds = itemsRef.current.map((x) => x.id);
            const rest = currentIds.filter((id) => id !== item.id);
            const idx = rest.indexOf(latestTarget.targetId);
            if (idx >= 0) {
              const insertAt =
                latestTarget.position === "before" ? idx : idx + 1;
              rest.splice(insertAt, 0, item.id);
              const changed = rest.some((id, i) => id !== currentIds[i]);
              if (changed) onReorderRef.current(rest);
            }
          }
        }

        setDraggingId(null);
        setDropTarget(null);
        setGhost(null);
      };

      const onUp = (ev: PointerEvent) => finish(ev, false);
      const onCancel = (ev: PointerEvent) => finish(ev, true);

      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [],
  );

  if (items.length === 0) return null;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-1.5 px-2 text-[10px] font-black uppercase tracking-widest text-[var(--gray)]">
        <span className="inline-flex items-center gap-1.5">
          <Pin className="h-3 w-3 text-[var(--red)]" />
          <span>Favorit</span>
        </span>
        {items.length >= 2 && (
          <span className="text-[9px] font-bold normal-case tracking-normal opacity-75">
            Seret untuk urutkan
          </span>
        )}
      </div>

      <div ref={listRef} className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isBeingDragged = draggingId === item.id;
          const showTopBar =
            dropTarget?.targetId === item.id &&
            dropTarget.position === "before";
          const showBottomBar =
            dropTarget?.targetId === item.id && dropTarget.position === "after";

          const innerContent = (isActive: boolean) => (
            <>
              <span
                className={cn(
                  "grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] border-[1.5px] transition-colors",
                  isActive
                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                    : "border-transparent text-[var(--gray)] group-hover:text-[var(--red)]",
                )}
              >
                <Icon className="h-[16px] w-[16px]" strokeWidth={2.4} />
              </span>
              <span className="truncate flex-1">{item.label}</span>
              {item.external && (
                <ExternalLink className="h-3 w-3 shrink-0 opacity-65" />
              )}
              <span className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => onUnpin(item.id, e)}
                  onPointerDown={(e) => e.stopPropagation()}
                  title="Lepas pin favorit"
                  aria-label="Lepas pin favorit"
                  className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100 cursor-pointer"
                >
                  <PinOff className="h-3.5 w-3.5" />
                </button>
                {items.length >= 2 && (
                  <span
                    role="button"
                    tabIndex={-1}
                    title="Tahan & geser untuk urutkan favorit"
                    aria-label={`Geser urutan ${item.label}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const rowEl = e.currentTarget.closest<HTMLElement>(
                        "[data-fav-item-id]",
                      );
                      if (rowEl) startDrag(e, item, rowEl, true);
                    }}
                    className="grid h-6 w-5 place-items-center rounded-md opacity-55 transition-opacity hover:opacity-100 lg:opacity-0 lg:group-hover:opacity-80 cursor-grab active:cursor-grabbing touch-none"
                  >
                    <GripVertical className="h-3.5 w-3.5" />
                  </span>
                )}
              </span>
            </>
          );

          return (
            <div
              key={item.id}
              data-fav-item-id={item.id}
              onPointerDown={(e) => {
                if (e.pointerType !== "mouse") return;
                const target = e.target as HTMLElement | null;
                if (target?.closest("button")) return;
                startDrag(e, item, e.currentTarget, false);
              }}
              onClickCapture={(e) => {
                if (performance.now() < suppressClickUntilRef.current) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              className={cn(
                "relative transition-opacity",
                isBeingDragged && "opacity-35",
              )}
            >
              {showTopBar && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-0.5 left-2 right-2 z-20 flex items-center"
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--red)] ring-2 ring-[var(--surface)]" />
                  <span className="h-[2.5px] flex-1 rounded-full bg-[var(--red)]" />
                </div>
              )}

              {item.external ? (
                <a
                  href={item.path}
                  target="_blank"
                  rel="noreferrer"
                  className="group relative flex items-center gap-2.5 rounded-[12px] border-2 border-transparent px-2.5 py-2 text-[0.84rem] font-bold text-[var(--ink)] transition-all duration-150 hover:bg-[var(--paper-2)] active:translate-x-[1px] active:translate-y-[1px]"
                >
                  {innerContent(false)}
                </a>
              ) : (
                <NavLink
                  to={item.path}
                  end={item.path === "/"}
                  onMouseEnter={() => preloadRoute(item.path)}
                  onFocus={() => preloadRoute(item.path)}
                  onTouchStart={() => preloadRoute(item.path)}
                  className={({ isActive }) =>
                    cn(
                      "group relative flex items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-[0.84rem] font-bold transition-all duration-150",
                      isActive
                        ? "bg-[var(--red)] text-white font-extrabold border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)]"
                        : "text-[var(--ink)] border-2 border-transparent hover:bg-[var(--paper-2)] active:translate-x-[1px] active:translate-y-[1px]",
                    )
                  }
                >
                  {({ isActive }) => innerContent(isActive)}
                </NavLink>
              )}

              {showBottomBar && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-0.5 left-2 right-2 z-20 flex items-center"
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--red)] ring-2 ring-[var(--surface)]" />
                  <span className="h-[2.5px] flex-1 rounded-full bg-[var(--red)]" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {ghost &&
        createPortal(
          <div
            aria-hidden="true"
            style={{
              position: "fixed",
              left: ghost.x - ghost.offsetX,
              top: ghost.y - ghost.offsetY,
              width: ghost.width,
              zIndex: 220,
              pointerEvents: "none",
            }}
            className="flex items-center gap-2.5 rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-2 text-[0.84rem] font-black text-[var(--on-yellow)] shadow-[5px_5px_0_var(--sh)] rotate-[1deg]"
          >
            <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] border-[1.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--red)]">
              <ghost.item.icon className="h-[16px] w-[16px]" strokeWidth={2.4} />
            </span>
            <span className="truncate flex-1">{ghost.item.label}</span>
            <GripVertical className="h-3.5 w-3.5 shrink-0 opacity-75" />
          </div>,
          document.body,
        )}
    </div>
  );
}
