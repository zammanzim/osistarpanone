import * as React from "react";

export interface MarqueeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface UseDriveSelectionOptions {
  orderedKeys: string[];
  containerRef: React.RefObject<HTMLElement | null>;
}

/**
 * Mengelola seleksi ala File Explorer / Google Drive:
 * - single click (pilih 1)
 * - Ctrl/Cmd+Click (toggle)
 * - Shift+Click (pilih rentang)
 * - Ctrl+A (pilih semua)
 * - Arrow navigation
 * - Desktop marquee drag-box selection
 */
export function useDriveSelection({
  orderedKeys,
  containerRef,
}: UseDriveSelectionOptions) {
  const [selectedKeys, setSelectedKeys] = React.useState<Set<string>>(
    () => new Set(),
  );
  const anchorKeyRef = React.useRef<string | null>(null);
  const [marquee, setMarquee] = React.useState<MarqueeRect | null>(null);
  const marqueeStartRef = React.useRef<{ x: number; y: number } | null>(null);

  // Bersihkan key yang sudah tidak ada di daftar aktif
  React.useEffect(() => {
    const valid = new Set(orderedKeys);
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const k of prev) {
        if (valid.has(k)) next.add(k);
        else changed = true;
      }
      return changed ? next : prev;
    });
    if (anchorKeyRef.current && !valid.has(anchorKeyRef.current)) {
      anchorKeyRef.current = null;
    }
  }, [orderedKeys]);

  const clearSelection = React.useCallback(() => {
    setSelectedKeys((prev) => (prev.size === 0 ? prev : new Set()));
    anchorKeyRef.current = null;
  }, []);

  const selectAll = React.useCallback(() => {
    setSelectedKeys(new Set(orderedKeys));
    if (orderedKeys.length > 0 && !anchorKeyRef.current) {
      anchorKeyRef.current = orderedKeys[0];
    }
  }, [orderedKeys]);

  const selectOnly = React.useCallback((key: string) => {
    setSelectedKeys(new Set([key]));
    anchorKeyRef.current = key;
  }, []);

  const toggleSelect = React.useCallback((key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    anchorKeyRef.current = key;
  }, []);

  const handleItemClick = React.useCallback(
    (
      key: string,
      opts: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
    ) => {
      const multi = Boolean(opts.ctrlKey || opts.metaKey);
      if (opts.shiftKey && anchorKeyRef.current) {
        const aIdx = orderedKeys.indexOf(anchorKeyRef.current);
        const bIdx = orderedKeys.indexOf(key);
        if (aIdx >= 0 && bIdx >= 0) {
          const [start, end] = aIdx < bIdx ? [aIdx, bIdx] : [bIdx, aIdx];
          const range = orderedKeys.slice(start, end + 1);
          setSelectedKeys((prev) => {
            const next = multi ? new Set(prev) : new Set<string>();
            for (const k of range) next.add(k);
            return next;
          });
          return;
        }
      }
      if (multi) {
        toggleSelect(key);
        return;
      }
      selectOnly(key);
    },
    [orderedKeys, selectOnly, toggleSelect],
  );

  const moveFocus = React.useCallback(
    (delta: number, extend = false) => {
      if (orderedKeys.length === 0) return;
      const curKey =
        anchorKeyRef.current || Array.from(selectedKeys)[selectedKeys.size - 1];
      const curIdx = curKey ? orderedKeys.indexOf(curKey) : -1;
      const nextIdx =
        curIdx < 0
          ? delta > 0
            ? 0
            : orderedKeys.length - 1
          : Math.max(0, Math.min(orderedKeys.length - 1, curIdx + delta));
      const nextKey = orderedKeys[nextIdx];
      if (!nextKey) return;

      if (extend && curIdx >= 0) {
        setSelectedKeys((prev) => {
          const next = new Set(prev);
          next.add(nextKey);
          return next;
        });
        anchorKeyRef.current = nextKey;
      } else {
        selectOnly(nextKey);
      }

      const el = containerRef.current?.querySelector<HTMLElement>(
        `[data-drive-key="${CSS.escape(nextKey)}"]`,
      );
      el?.scrollIntoView({ block: "nearest" });
    },
    [orderedKeys, selectedKeys, selectOnly, containerRef],
  );

  // Desktop marquee drag-box selection pada area kosong
  const handleContainerPointerDown = React.useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // Jangan mulai marquee di atas kartu/baris/tombol/input
      if (
        target.closest("[data-drive-key]") ||
        target.closest("button") ||
        target.closest("a") ||
        target.closest("input") ||
        target.closest("[data-drive-no-marquee]")
      ) {
        return;
      }
      const container = containerRef.current;
      if (!container) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const additive = e.ctrlKey || e.metaKey || e.shiftKey;
      const baseSelection = additive ? new Set(selectedKeys) : new Set<string>();
      marqueeStartRef.current = { x: startX, y: startY };

      let didDrag = false;

      const onMove = (ev: PointerEvent) => {
        const s = marqueeStartRef.current;
        if (!s) return;
        const dx = ev.clientX - s.x;
        const dy = ev.clientY - s.y;
        if (!didDrag && Math.hypot(dx, dy) < 6) return;
        didDrag = true;

        const boxLeft = Math.min(s.x, ev.clientX);
        const boxTop = Math.min(s.y, ev.clientY);
        const boxRight = Math.max(s.x, ev.clientX);
        const boxBottom = Math.max(s.y, ev.clientY);

        const cRect = container.getBoundingClientRect();
        setMarquee({
          left: boxLeft - cRect.left + container.scrollLeft,
          top: boxTop - cRect.top + container.scrollTop,
          width: boxRight - boxLeft,
          height: boxBottom - boxTop,
        });

        const next = new Set(baseSelection);
        const nodes = container.querySelectorAll<HTMLElement>("[data-drive-key]");
        nodes.forEach((node) => {
          const k = node.getAttribute("data-drive-key");
          if (!k) return;
          const r = node.getBoundingClientRect();
          const hit =
            r.left < boxRight &&
            r.right > boxLeft &&
            r.top < boxBottom &&
            r.bottom > boxTop;
          if (hit) next.add(k);
        });
        setSelectedKeys(next);
      };

      const onUp = () => {
        marqueeStartRef.current = null;
        setMarquee(null);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (!didDrag && !additive) {
          clearSelection();
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [containerRef, selectedKeys, clearSelection],
  );

  return {
    selectedKeys,
    setSelectedKeys,
    clearSelection,
    selectAll,
    selectOnly,
    toggleSelect,
    handleItemClick,
    moveFocus,
    marquee,
    handleContainerPointerDown,
  };
}
