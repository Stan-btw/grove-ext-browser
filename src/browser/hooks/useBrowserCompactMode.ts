import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@grove/ui';
import { clampCompactSidebarWidth } from '../browserUtils';

const COMPACT_SIDEBAR_WIDTH_KEY = 'grove_browser_compact_sidebar_width';

function readStoredCompactWidth(): number | null {
  try {
    const raw = localStorage.getItem(COMPACT_SIDEBAR_WIDTH_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampCompactSidebarWidth(parsed) : null;
  } catch {
    return null;
  }
}

/**
 * Whether a compact-mode dismiss pointerdown landed inside the sidebar, and so
 * must NOT dismiss it.
 *
 * The real sidebar is tagged `data-browser-sidebar`. The collapsed 16px hover
 * strip is a bare `<aside>` that reveals the sidebar, so it is treated as
 * outside: clicking the strip should reveal, not dismiss.
 */
export function isCompactDismissInsideSidebar(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== 'function') return false;
  return Boolean(el.closest('[data-browser-sidebar]'));
}

export interface UseBrowserCompactModeOptions {
  showContentOverlay: boolean;
  shortcutsModalOpen: boolean;
  showHud: (msg: string) => void;
}

export function useBrowserCompactMode({
  showContentOverlay,
  shortcutsModalOpen,
  showHud,
}: UseBrowserCompactModeOptions) {
  const { t } = useI18n();
  const [isCompactMode, setIsCompactMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('grove_browser_compact_mode') === 'true';
    } catch {
      return false;
    }
  });

  const [compactPinned, setCompactPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('grove_browser_compact_sidebar_pinned') === 'true';
    } catch {
      return false;
    }
  });

  const [isCompactRevealed, setIsCompactRevealed] = useState(false);
  const [isCompactHiding, setIsCompactHiding] = useState(false);
  const [compactSidebarWidth, setCompactSidebarWidth] = useState<number | null>(readStoredCompactWidth);
  const [isResizingCompact, setIsResizingCompact] = useState(false);
  const isResizingCompactRef = useRef(false);
  const compactSidebarWidthRef = useRef<number | null>(compactSidebarWidth);
  compactSidebarWidthRef.current = compactSidebarWidth;
  const hoverLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [searchFocusedTrigger, setSearchFocusedTrigger] = useState(false);

  const effectiveCompact = isCompactMode && !showContentOverlay && !shortcutsModalOpen;
  const isExpandedInCompact =
    compactPinned || isCompactRevealed || isCompactHiding || isResizingCompact;

  const handleCompactHoverEnter = useCallback(() => {
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    setIsCompactHiding(false);
    setIsCompactRevealed(true);
  }, []);

  const handleCompactHoverLeave = useCallback(() => {
    if (isResizingCompactRef.current) return;
    if (hoverLeaveTimerRef.current) clearTimeout(hoverLeaveTimerRef.current);
    hoverLeaveTimerRef.current = setTimeout(() => {
      if (isResizingCompactRef.current) return;
      setIsCompactHiding(true);
      hoverLeaveTimerRef.current = setTimeout(() => {
        setIsCompactRevealed(false);
        setIsCompactHiding(false);
      }, 200);
    }, 100);
  }, []);

  const handleCompactResizeStart = useCallback(() => {
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    isResizingCompactRef.current = true;
    setIsResizingCompact(true);
    setIsCompactHiding(false);
    setIsCompactRevealed(true);
  }, []);

  const handleCompactResizeChange = useCallback((nextWidth: number) => {
    const clamped = clampCompactSidebarWidth(nextWidth);
    compactSidebarWidthRef.current = clamped;
    setCompactSidebarWidth(clamped);
  }, []);

  const handleCompactResizeEnd = useCallback(() => {
    isResizingCompactRef.current = false;
    setIsResizingCompact(false);
    const width = compactSidebarWidthRef.current;
    if (width !== null) {
      try {
        localStorage.setItem(COMPACT_SIDEBAR_WIDTH_KEY, String(width));
      } catch {
        /* ignore storage errors */
      }
    }
  }, []);

  const handleCompactResizeReset = useCallback(() => {
    compactSidebarWidthRef.current = null;
    setCompactSidebarWidth(null);
    try {
      localStorage.removeItem(COMPACT_SIDEBAR_WIDTH_KEY);
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const handleToggleCompactPin = useCallback(() => {
    setCompactPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('grove_browser_compact_sidebar_pinned', String(next));
      } catch {
        /* ignore storage errors */
      }
      showHud(next ? t('browser.hud.sidebarPinned') : t('browser.hud.sidebarAutoHide'));
      return next;
    });
  }, [showHud]);

  const handleToggleCompactMode = useCallback(() => {
    setIsCompactMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('grove_browser_compact_mode', String(next));
      } catch {
        /* ignore storage errors */
      }
      showHud(next ? t('browser.hud.compactModeOn') : t('browser.hud.standardModeOn'));
      return next;
    });
  }, [showHud]);

  useEffect(() => {
    const onCompactChanged = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (typeof detail === 'boolean') setIsCompactMode(detail);
    };
    window.addEventListener('grove_browser_compact_changed', onCompactChanged);
    return () => window.removeEventListener('grove_browser_compact_changed', onCompactChanged);
  }, []);

  const handleCompactDismiss = useCallback(() => {
    if (compactPinned || !isExpandedInCompact) return;
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    setIsCompactHiding(true);
    hoverLeaveTimerRef.current = setTimeout(() => {
      setIsCompactRevealed(false);
      setIsCompactHiding(false);
      hoverLeaveTimerRef.current = null;
    }, 200);
  }, [compactPinned, isExpandedInCompact]);

  useEffect(() => {
    if (!isCompactMode || compactPinned) return;
    const onPointerDown = (e: PointerEvent) => {
      if (isResizingCompactRef.current) return;
      if (isCompactDismissInsideSidebar(e.target)) return;
      handleCompactDismiss();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [isCompactMode, compactPinned, handleCompactDismiss]);

  return {
    isCompactMode,
    compactPinned,
    isCompactRevealed,
    isCompactHiding,
    compactSidebarWidth,
    isResizingCompact,
    effectiveCompact,
    isExpandedInCompact,
    searchFocusedTrigger,
    setSearchFocusedTrigger,
    handleCompactHoverEnter,
    handleCompactHoverLeave,
    handleToggleCompactPin,
    handleToggleCompactMode,
    handleCompactResizeStart,
    handleCompactResizeChange,
    handleCompactResizeEnd,
    handleCompactResizeReset,
  };
}
