import * as React from "react";
import { createPortal } from "react-dom";
import {
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type {
  ResolvedSidebarGroup,
  ResolvedSidebarItem,
} from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";

export interface ItemDropTarget {
  groupId: string;
  targetItemId: string | null;
  position: "before" | "after" | "start" | "end";
}

export interface GroupDropTarget {
  targetGroupId: string;
  position: "before" | "after";
}

interface SidebarEditListProps {
  navRef: React.RefObject<HTMLElement | null>;
  groups: ResolvedSidebarGroup[];
  items: ResolvedSidebarItem[];
  onMoveItem: (itemId: string, target: ItemDropTarget) => void;
  onMoveGroup: (groupId: string, target: GroupDropTarget) => void;
  onEditItem: (item: ResolvedSidebarItem) => void;
  onDeleteItem: (item: ResolvedSidebarItem) => void;
  onToggleHidden: (itemId: string) => void;
  onAddItemToGroup: (groupId: string) => void;
  onEditGroup: (group: ResolvedSidebarGroup) => void;
}

type DragGhostState =
  | {
      kind: "item";
      item: ResolvedSidebarItem;
      x: number;
      y: number;
      width: number;
      offsetX: number;
      offsetY: number;
    }
  | {
      kind: "group";
      group: ResolvedSidebarGroup;
      count: number;
      x: number;
      y: number;
      width: number;
      offsetX: number;
      offsetY: number;
    };

export function SidebarEditList({
  navRef,
  groups,
  items,
  onMoveItem,
  onMoveGroup,
  onEditItem,
  onDeleteItem,
  onToggleHidden,
  onAddItemToGroup,
  onEditGroup,
}: SidebarEditListProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [draggingItemId, setDraggingItemId] = React.useState<string | null>(
    null,
  );
  const [draggingGroupId, setDraggingGroupId] = React.useState<string | null>(
    null,
  );
  const [itemDrop, setItemDrop] = React.useState<ItemDropTarget | null>(null);
  const [groupDrop, setGroupDrop] = React.useState<GroupDropTarget | null>(
    null,
  );
  const [ghost, setGhost] = React.useState<DragGhostState | null>(null);

  const suppressClickUntilRef = React.useRef(0);
  const onMoveItemRef = React.useRef(onMoveItem);
  onMoveItemRef.current = onMoveItem;
  const onMoveGroupRef = React.useRef(onMoveGroup);
  onMoveGroupRef.current = onMoveGroup;

  // Map item per grup
  const itemsByGroup = React.useMemo(() => {
    const map = new Map<string, ResolvedSidebarItem[]>();
    for (const g of groups) map.set(g.id, []);
    const fallbackGroup = groups.find((g) => !g.superOnly) || groups[0];
    for (const item of items) {
      const bucket = map.get(item.groupId);
      if (bucket) bucket.push(item);
      else if (fallbackGroup) map.get(fallbackGroup.id)?.push(item);
    }
    return map;
  }, [groups, items]);

  // Helper auto-scroll saat drag dekat tepi atas/bawah <nav>
  const startAutoScrollLoop = React.useCallback(
    (getClientY: () => number, onScrolled: () => void) => {
      let rafId = 0;
      const tick = () => {
        const nav = navRef.current;
        if (nav) {
          const rect = nav.getBoundingClientRect();
          const y = getClientY();
          const edge = 52;
          let delta = 0;
          if (y < rect.top + edge) {
            const ratio = Math.min(1, (rect.top + edge - y) / edge);
            delta = -Math.ceil(3 + ratio * 9);
          } else if (y > rect.bottom - edge) {
            const ratio = Math.min(1, (y - (rect.bottom - edge)) / edge);
            delta = Math.ceil(3 + ratio * 9);
          }
          if (delta !== 0) {
            const prev = nav.scrollTop;
            nav.scrollTop += delta;
            if (nav.scrollTop !== prev) onScrolled();
          }
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    },
    [navRef],
  );

  // --- Drag & Drop Item (reorder + pindah antar grup) ---
  const startItemDrag = React.useCallback(
    (
      e: React.PointerEvent,
      item: ResolvedSidebarItem,
      rowEl: HTMLElement,
      immediate: boolean,
    ) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;

      const pid = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const rect = rowEl.getBoundingClientRect();
      const offsetX = startX - rect.left;
      const offsetY = startY - rect.top;
      const width = rect.width;

      let active = false;
      let latestY = startY;
      let latestDrop: ItemDropTarget | null = null;
      let stopScroll: (() => void) | null = null;

      const computeDrop = (clientY: number): ItemDropTarget | null => {
        const root = containerRef.current;
        if (!root) return null;

        // 1. Cek apakah pointer berada di atas salah satu item row
        const itemEls = Array.from(
          root.querySelectorAll<HTMLElement>("[data-edit-item-id]"),
        );
        for (const el of itemEls) {
          const r = el.getBoundingClientRect();
          if (clientY >= r.top - 4 && clientY <= r.bottom + 4) {
            const tid = el.dataset.editItemId || "";
            const gid = el.dataset.editItemGroup || "";
            if (!gid) continue;
            if (tid === item.id) return null;
            const mid = r.top + r.height / 2;
            return {
              groupId: gid,
              targetItemId: tid,
              position: clientY < mid ? "before" : "after",
            };
          }
        }

        // 2. Cek apakah berada di header grup atau dropzone grup kosong
        const groupEls = Array.from(
          root.querySelectorAll<HTMLElement>("[data-edit-group-section]"),
        );
        for (const sec of groupEls) {
          const r = sec.getBoundingClientRect();
          if (clientY >= r.top - 6 && clientY <= r.bottom + 6) {
            const gid = sec.dataset.editGroupSection || "";
            if (!gid) continue;
            const head = sec.querySelector<HTMLElement>("[data-edit-group-head]");
            const headRect = head?.getBoundingClientRect();
            if (headRect && clientY <= headRect.bottom + 6) {
              return { groupId: gid, targetItemId: null, position: "start" };
            }
            return { groupId: gid, targetItemId: null, position: "end" };
          }
        }

        // 3. Fallback ke item atau grup terdekat secara vertikal
        let best: ItemDropTarget | null = null;
        let bestDist = Infinity;
        for (const el of itemEls) {
          const tid = el.dataset.editItemId || "";
          const gid = el.dataset.editItemGroup || "";
          if (!tid || !gid || tid === item.id) continue;
          const r = el.getBoundingClientRect();
          const mid = r.top + r.height / 2;
          const dist = Math.abs(clientY - mid);
          if (dist < bestDist) {
            bestDist = dist;
            best = {
              groupId: gid,
              targetItemId: tid,
              position: clientY < mid ? "before" : "after",
            };
          }
        }
        return best;
      };

      const updateDrop = (cy: number) => {
        const next = computeDrop(cy);
        latestDrop = next;
        setItemDrop((prev) =>
          prev?.groupId === next?.groupId &&
          prev?.targetItemId === next?.targetItemId &&
          prev?.position === next?.position
            ? prev
            : next,
        );
      };

      const activate = (cx: number, cy: number) => {
        if (active) return;
        active = true;
        document.body.style.userSelect = "none";
        setDraggingItemId(item.id);
        setGhost({
          kind: "item",
          item,
          x: cx,
          y: cy,
          width,
          offsetX,
          offsetY,
        });
        updateDrop(cy);
        stopScroll = startAutoScrollLoop(
          () => latestY,
          () => updateDrop(latestY),
        );
      };

      if (immediate) {
        e.preventDefault();
        activate(startX, startY);
      }

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        latestY = ev.clientY;
        if (!active) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
          activate(ev.clientX, ev.clientY);
        }
        if (ev.cancelable) ev.preventDefault();
        setGhost((prev) =>
          prev ? { ...prev, x: ev.clientX, y: ev.clientY } : prev,
        );
        updateDrop(ev.clientY);
      };

      const finish = (ev: PointerEvent, cancelled: boolean) => {
        if (ev.pointerId !== pid) return;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        stopScroll?.();
        document.body.style.userSelect = "";

        if (active) {
          suppressClickUntilRef.current = performance.now() + 280;
          if (!cancelled && latestDrop) {
            onMoveItemRef.current(item.id, latestDrop);
          }
        }

        setDraggingItemId(null);
        setItemDrop(null);
        setGhost(null);
      };

      const onUp = (ev: PointerEvent) => finish(ev, false);
      const onCancel = (ev: PointerEvent) => finish(ev, true);

      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [startAutoScrollLoop],
  );

  // --- Drag & Drop Grup (reorder urutan grup) ---
  const startGroupDrag = React.useCallback(
    (
      e: React.PointerEvent,
      group: ResolvedSidebarGroup,
      count: number,
      headEl: HTMLElement,
      immediate: boolean,
    ) => {
      if (groups.length < 2) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      const pid = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const rect = headEl.getBoundingClientRect();
      const offsetX = startX - rect.left;
      const offsetY = startY - rect.top;
      const width = rect.width;

      let active = false;
      let latestY = startY;
      let latestDrop: GroupDropTarget | null = null;
      let stopScroll: (() => void) | null = null;

      const computeDrop = (clientY: number): GroupDropTarget | null => {
        const root = containerRef.current;
        if (!root) return null;
        const secs = Array.from(
          root.querySelectorAll<HTMLElement>("[data-edit-group-section]"),
        );
        let best: GroupDropTarget | null = null;
        let bestDist = Infinity;
        for (const sec of secs) {
          const gid = sec.dataset.editGroupSection || "";
          if (!gid || gid === group.id) continue;
          const r = sec.getBoundingClientRect();
          const mid = r.top + r.height / 2;
          const dist = Math.abs(clientY - mid);
          if (dist < bestDist) {
            bestDist = dist;
            best = {
              targetGroupId: gid,
              position: clientY < mid ? "before" : "after",
            };
          }
        }
        return best;
      };

      const updateDrop = (cy: number) => {
        const next = computeDrop(cy);
        latestDrop = next;
        setGroupDrop((prev) =>
          prev?.targetGroupId === next?.targetGroupId &&
          prev?.position === next?.position
            ? prev
            : next,
        );
      };

      const activate = (cx: number, cy: number) => {
        if (active) return;
        active = true;
        document.body.style.userSelect = "none";
        setDraggingGroupId(group.id);
        setGhost({
          kind: "group",
          group,
          count,
          x: cx,
          y: cy,
          width,
          offsetX,
          offsetY,
        });
        updateDrop(cy);
        stopScroll = startAutoScrollLoop(
          () => latestY,
          () => updateDrop(latestY),
        );
      };

      if (immediate) {
        e.preventDefault();
        activate(startX, startY);
      }

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        latestY = ev.clientY;
        if (!active) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
          activate(ev.clientX, ev.clientY);
        }
        if (ev.cancelable) ev.preventDefault();
        setGhost((prev) =>
          prev ? { ...prev, x: ev.clientX, y: ev.clientY } : prev,
        );
        updateDrop(ev.clientY);
      };

      const finish = (ev: PointerEvent, cancelled: boolean) => {
        if (ev.pointerId !== pid) return;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        stopScroll?.();
        document.body.style.userSelect = "";

        if (active) {
          suppressClickUntilRef.current = performance.now() + 280;
          if (!cancelled && latestDrop) {
            onMoveGroupRef.current(group.id, latestDrop);
          }
        }

        setDraggingGroupId(null);
        setGroupDrop(null);
        setGhost(null);
      };

      const onUp = (ev: PointerEvent) => finish(ev, false);
      const onCancel = (ev: PointerEvent) => finish(ev, true);

      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [groups.length, startAutoScrollLoop],
  );

  return (
    <div ref={containerRef} className="space-y-3 pb-2">
      {groups.map((group) => {
        const GroupIcon = group.icon;
        const groupItems = itemsByGroup.get(group.id) || [];
        const isGroupDragged = draggingGroupId === group.id;
        const showGroupBefore =
          groupDrop?.targetGroupId === group.id &&
          groupDrop.position === "before";
        const showGroupAfter =
          groupDrop?.targetGroupId === group.id &&
          groupDrop.position === "after";
        const isGroupReceivingItem =
          itemDrop !== null &&
          itemDrop.groupId === group.id &&
          itemDrop.targetItemId === null;

        return (
          <div
            key={group.id}
            data-edit-group-section={group.id}
            className={cn(
              "relative rounded-[14px] border-2 p-1.5 transition-all",
              isGroupDragged
                ? "border-dashed border-[var(--red)] bg-[var(--paper-2)]/70 opacity-45"
                : isGroupReceivingItem
                  ? "border-[var(--red)] bg-[var(--tone-red-bg)]/45 shadow-[2.5px_2.5px_0_var(--red)]"
                  : "border-[var(--line)] bg-[var(--paper)]/65",
            )}
          >
            {showGroupBefore && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 left-1 right-1 z-20 flex items-center"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--red)] ring-2 ring-[var(--surface)]" />
                <span className="h-[3px] flex-1 rounded-full bg-[var(--red)]" />
              </div>
            )}

            {/* Header Grup (draggable) */}
            <div
              data-edit-group-head={group.id}
              onPointerDown={(e) => {
                if (e.pointerType !== "mouse") return;
                const tgt = e.target as HTMLElement | null;
                if (tgt?.closest("button")) return;
                startGroupDrag(e, group, groupItems.length, e.currentTarget, false);
              }}
              className="mb-1.5 flex items-center gap-1 rounded-[10px] px-1 py-1"
            >
              <span
                role="button"
                tabIndex={-1}
                title="Tahan & geser untuk ubah urutan grup"
                aria-label={`Geser grup ${group.name}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const headEl = e.currentTarget.closest<HTMLElement>(
                    "[data-edit-group-head]",
                  );
                  if (headEl) {
                    startGroupDrag(e, group, groupItems.length, headEl, true);
                  }
                }}
                className="grid h-6 w-5 shrink-0 place-items-center rounded-md text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-grab active:cursor-grabbing touch-none"
              >
                <GripVertical className="h-3.5 w-3.5" />
              </span>

              <span
                className={cn(
                  "inline-flex min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
                  group.badgeClass,
                )}
              >
                <GroupIcon className="h-3 w-3 shrink-0" />
                <span className="truncate">{group.name}</span>
              </span>

              <span className="tabular ml-0.5 text-[10px] font-black text-[var(--gray)]">
                {groupItems.length}
              </span>

              <div className="ml-auto flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onAddItemToGroup(group.id)}
                  title={`Tambah menu di grup ${group.name}`}
                  aria-label={`Tambah menu di grup ${group.name}`}
                  className="grid h-6 w-6 place-items-center rounded-[7px] text-[var(--gray)] transition-colors hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
                </button>
                <button
                  type="button"
                  onClick={() => onEditGroup(group)}
                  title={`Edit grup ${group.name}`}
                  aria-label={`Edit grup ${group.name}`}
                  className="grid h-6 w-6 place-items-center rounded-[7px] text-[var(--gray)] transition-colors hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <Pencil className="h-3 w-3" strokeWidth={2.4} />
                </button>
              </div>
            </div>

            {/* Daftar Item di dalam Grup */}
            {groupItems.length === 0 ? (
              <div className="rounded-[10px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)]/70 px-2.5 py-3 text-center text-[11px] font-bold text-[var(--gray)]">
                Tarik menu ke sini atau klik +
              </div>
            ) : (
              <div className="space-y-1">
                {groupItems.map((item) => {
                  const Icon = item.icon;
                  const isDragged = draggingItemId === item.id;
                  const showBefore =
                    itemDrop?.targetItemId === item.id &&
                    itemDrop.position === "before";
                  const showAfter =
                    itemDrop?.targetItemId === item.id &&
                    itemDrop.position === "after";

                  return (
                    <div
                      key={item.id}
                      data-edit-item-id={item.id}
                      data-edit-item-group={group.id}
                      onPointerDown={(e) => {
                        if (e.pointerType !== "mouse") return;
                        const tgt = e.target as HTMLElement | null;
                        if (tgt?.closest("button")) return;
                        startItemDrag(e, item, e.currentTarget, false);
                      }}
                      onClick={() => {
                        if (performance.now() < suppressClickUntilRef.current) {
                          return;
                        }
                        onEditItem(item);
                      }}
                      className={cn(
                        "group relative flex items-center gap-1.5 rounded-[11px] border-2 px-1.5 py-1.5 transition-all select-none cursor-pointer",
                        isDragged
                          ? "border-dashed border-[var(--red)] bg-[var(--paper-2)] opacity-35"
                          : item.hidden
                            ? "border-dashed border-[var(--line)] bg-[var(--paper)]/70 opacity-60 hover:opacity-95"
                            : "border-[var(--bd)]/25 bg-[var(--surface)] hover:border-[var(--bd)] hover:shadow-[2px_2px_0_var(--sh)]",
                      )}
                    >
                      {showBefore && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-1.5 left-1 right-1 z-20 flex items-center"
                        >
                          <span className="h-2 w-2 rounded-full bg-[var(--red)] ring-2 ring-[var(--surface)]" />
                          <span className="h-[2.5px] flex-1 rounded-full bg-[var(--red)]" />
                        </div>
                      )}

                      {/* Grip Handle (immediate drag on mouse & touch) */}
                      <span
                        role="button"
                        tabIndex={-1}
                        title="Tahan & geser untuk pindah urutan atau grup"
                        aria-label={`Geser menu ${item.label}`}
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const rowEl = e.currentTarget.closest<HTMLElement>(
                            "[data-edit-item-id]",
                          );
                          if (rowEl) startItemDrag(e, item, rowEl, true);
                        }}
                        className="grid h-7 w-5 shrink-0 place-items-center rounded-md text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-grab active:cursor-grabbing touch-none"
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>

                      <span
                        className={cn(
                          "grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border-[1.5px]",
                          item.hidden
                            ? "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)]"
                            : item.kind === "custom"
                              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                              : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink)]",
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={2.4} />
                      </span>

                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={cn(
                              "truncate text-xs font-extrabold text-[var(--ink)]",
                              item.hidden && "line-through text-[var(--gray)]",
                            )}
                          >
                            {item.label}
                          </span>
                          {item.superOnly && (
                            <Crown
                              className="h-3 w-3 shrink-0 text-[var(--red)]"
                              aria-label="Khusus Super Admin"
                            />
                          )}
                          {item.external && (
                            <ExternalLink
                              className="h-2.5 w-2.5 shrink-0 text-[var(--gray)]"
                              aria-label="Link eksternal"
                            />
                          )}
                        </div>
                        <div className="truncate text-[10px] font-semibold text-[var(--gray)]">
                          {item.hidden
                            ? "Tersembunyi"
                            : item.kind === "custom"
                              ? `Custom · ${item.path}`
                              : item.label !== item.defaultLabel
                                ? `Asli: ${item.defaultLabel}`
                                : item.path}
                        </div>
                      </div>

                      {/* Aksi cepat: Hide/Show + Edit + Hapus */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleHidden(item.id);
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          title={
                            item.hidden
                              ? "Tampilkan kembali di sidebar"
                              : "Sembunyikan dari sidebar"
                          }
                          aria-label={
                            item.hidden
                              ? `Tampilkan ${item.label}`
                              : `Sembunyikan ${item.label}`
                          }
                          className={cn(
                            "grid h-6 w-6 place-items-center rounded-[7px] transition-colors cursor-pointer",
                            item.hidden
                              ? "bg-[var(--yellow)] text-[var(--on-yellow)] hover:brightness-95"
                              : "text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]",
                          )}
                        >
                          {item.hidden ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditItem(item);
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          title={`Edit ${item.label}`}
                          aria-label={`Edit ${item.label}`}
                          className="grid h-6 w-6 place-items-center rounded-[7px] text-[var(--gray)] transition-colors hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteItem(item);
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          disabled={items.length <= 1}
                          title={
                            items.length <= 1
                              ? "Minimal harus ada 1 menu di sidebar"
                              : `Hapus ${item.label}`
                          }
                          aria-label={`Hapus ${item.label}`}
                          className="grid h-6 w-6 place-items-center rounded-[7px] text-[var(--gray)] transition-colors hover:bg-[var(--tone-red-bg)] hover:text-[var(--tone-red-fg)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>

                      {showAfter && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -bottom-1.5 left-1 right-1 z-20 flex items-center"
                        >
                          <span className="h-2 w-2 rounded-full bg-[var(--red)] ring-2 ring-[var(--surface)]" />
                          <span className="h-[2.5px] flex-1 rounded-full bg-[var(--red)]" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {showGroupAfter && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2 left-1 right-1 z-20 flex items-center"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--red)] ring-2 ring-[var(--surface)]" />
                <span className="h-[3px] flex-1 rounded-full bg-[var(--red)]" />
              </div>
            )}
          </div>
        );
      })}

      {/* Floating Ghost Preview via Portal */}
      {ghost &&
        createPortal(
          ghost.kind === "item" ? (
            <div
              aria-hidden="true"
              style={{
                position: "fixed",
                left: ghost.x - ghost.offsetX,
                top: ghost.y - ghost.offsetY,
                width: ghost.width,
                zIndex: 230,
                pointerEvents: "none",
              }}
              className="flex items-center gap-2 rounded-[11px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-2.5 py-2 text-[var(--ink)] shadow-[5px_5px_0_var(--sh)] rotate-[1.2deg]"
            >
              <GripVertical className="h-3.5 w-3.5 shrink-0 opacity-75" />
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border-[1.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--red)]">
                <ghost.item.icon className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
              <span className="truncate flex-1 text-xs font-black">
                {ghost.item.label}
              </span>
            </div>
          ) : (
            <div
              aria-hidden="true"
              style={{
                position: "fixed",
                left: ghost.x - ghost.offsetX,
                top: ghost.y - ghost.offsetY,
                width: ghost.width,
                zIndex: 230,
                pointerEvents: "none",
              }}
              className="flex items-center gap-2 rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-2.5 py-2 shadow-[5px_5px_0_var(--sh)] rotate-[1deg]"
            >
              <GripVertical className="h-3.5 w-3.5 shrink-0 text-[var(--gray)]" />
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider",
                  ghost.group.badgeClass,
                )}
              >
                <ghost.group.icon className="h-3 w-3" />
                <span>{ghost.group.name}</span>
              </span>
              <span className="ml-auto text-[11px] font-black text-[var(--gray)]">
                {ghost.count} menu
              </span>
            </div>
          ),
          document.body,
        )}
    </div>
  );
}
