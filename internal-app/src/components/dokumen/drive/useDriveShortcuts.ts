import * as React from "react";

export interface DriveShortcutHandlers {
  enabled: boolean;
  onNewFolder?: () => void;
  onUpload?: () => void;
  onRename?: () => void;
  onDelete?: () => void;
  onCopy?: () => void;
  onCut?: () => void;
  onPaste?: () => void;
  onDuplicate?: () => void;
  onSelectAll?: () => void;
  onOpen?: () => void;
  onGoBack?: () => void;
  onEscape?: () => void;
  onFocusSearch?: () => void;
  onToggleInspector?: () => void;
  onToggleHelp?: () => void;
  onArrow?: (delta: number, extend: boolean) => void;
}

function isInputFocused(target: EventTarget | null): boolean {
  const el = target instanceof HTMLElement ? target : document.activeElement;
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable || el.closest('[contenteditable="true"]')) return true;
  return false;
}

function hasOpenModal(): boolean {
  return Boolean(
    document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [data-osis-ctx-menu]',
    ),
  );
}

/**
 * Keyboard shortcuts ala Google Drive / Windows Explorer.
 * Catatan: Ctrl+Shift+N dicadangkan oleh Chrome untuk Incognito, jadi folder baru
 * memakai Shift+F atau Alt+N.
 */
export function useDriveShortcuts(handlers: DriveShortcutHandlers) {
  const ref = React.useRef(handlers);
  ref.current = handlers;

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const h = ref.current;
      if (!h.enabled) return;

      const key = e.key;
      const lower = key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // Escape tetap boleh dipakai bila focus tidak di modal
      if (key === "Escape") {
        if (hasOpenModal()) return;
        if (isInputFocused(e.target)) return;
        h.onEscape?.();
        return;
      }

      if (hasOpenModal()) return;

      // Ctrl+F tetap kita tangkap untuk search bar Drive (kecuali user lagi ngetik di input)
      if (mod && lower === "f" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        h.onFocusSearch?.();
        return;
      }

      if (isInputFocused(e.target)) return;

      if (mod && !e.shiftKey && !e.altKey) {
        if (lower === "a") {
          e.preventDefault();
          h.onSelectAll?.();
          return;
        }
        if (lower === "c") {
          e.preventDefault();
          h.onCopy?.();
          return;
        }
        if (lower === "x") {
          e.preventDefault();
          h.onCut?.();
          return;
        }
        if (lower === "v") {
          e.preventDefault();
          h.onPaste?.();
          return;
        }
        if (lower === "d") {
          e.preventDefault();
          h.onDuplicate?.();
          return;
        }
        return;
      }

      // Alt+N -> Folder Baru
      if (e.altKey && !mod && !e.shiftKey && lower === "n") {
        e.preventDefault();
        h.onNewFolder?.();
        return;
      }

      // Shift+F -> Folder Baru, Shift+U -> Upload
      if (e.shiftKey && !mod && !e.altKey) {
        if (lower === "f") {
          e.preventDefault();
          h.onNewFolder?.();
          return;
        }
        if (lower === "u") {
          e.preventDefault();
          h.onUpload?.();
          return;
        }
      }

      if (mod || e.altKey) return;

      if (key === "F2") {
        e.preventDefault();
        h.onRename?.();
        return;
      }
      if (key === "Delete") {
        e.preventDefault();
        h.onDelete?.();
        return;
      }
      if (key === "Backspace") {
        e.preventDefault();
        h.onGoBack?.();
        return;
      }
      if (key === "Enter" || key === " ") {
        // Biarkan tombol asli yang sedang fokus bekerja normal
        const el = e.target instanceof HTMLElement ? e.target : null;
        if (el && (el.tagName === "BUTTON" || el.tagName === "A")) return;
        e.preventDefault();
        h.onOpen?.();
        return;
      }
      if (key === "/") {
        e.preventDefault();
        h.onFocusSearch?.();
        return;
      }
      if (key === "?") {
        e.preventDefault();
        h.onToggleHelp?.();
        return;
      }
      if (lower === "i") {
        e.preventDefault();
        h.onToggleInspector?.();
        return;
      }
      if (key === "ArrowDown" || key === "ArrowRight") {
        e.preventDefault();
        h.onArrow?.(1, e.shiftKey);
        return;
      }
      if (key === "ArrowUp" || key === "ArrowLeft") {
        e.preventDefault();
        h.onArrow?.(-1, e.shiftKey);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
