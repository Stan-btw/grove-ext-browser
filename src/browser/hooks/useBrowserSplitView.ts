import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { GroveSettings } from '../../types';
import type { BrowserTabInfo } from '../../ui/browserBridge';
import { useI18n } from '@grove/ui';
import { shouldPersistBrowserSession } from '../browserUtils';
import {
  SPLIT_STATE_STORAGE_KEY,
  clampSplitRatio,
  isWebTabForSplit,
  parseSplitSession,
  reconcileSplitView,
  restoreSplitViewFromTabs,
  serializeSplitSession,
  splitDropSideAt,
  type SplitViewState,
} from '../splitLayout';

export interface UseBrowserSplitViewDeps {
  tabs: BrowserTabInfo[];
  activeTabId: number | null;
  settings: GroveSettings | null;
  contentRef: RefObject<HTMLDivElement | null>;
  onFocusSplitTab: (tabId: number) => void;
  showHud: (msg: string) => void;
}

export function useBrowserSplitView({
  tabs,
  activeTabId,
  settings,
  contentRef,
  onFocusSplitTab,
  showHud,
}: UseBrowserSplitViewDeps) {
  const { t } = useI18n();
  const [splitView, setSplitView] = useState<SplitViewState | null>(null);
  const [splitDropSide, setSplitDropSide] = useState<'left' | 'right' | null>(null);
  const [isDraggingDivider, setIsDraggingDivider] = useState(false);

  const restoredOnceRef = useRef(false);
  const lastPersistedRef = useRef<string | null>(null);

  // Restore saved Split View once restored session tabs have loaded
  useEffect(() => {
    if (restoredOnceRef.current || tabs.length < 2) return;
    if (settings?.browserRestoreSession === false) {
      restoredOnceRef.current = true;
      return;
    }
    try {
      const persisted = parseSplitSession(localStorage.getItem(SPLIT_STATE_STORAGE_KEY));
      const restored = restoreSplitViewFromTabs(persisted, tabs);
      if (restored) {
        setSplitView(restored);
        const focusId = restored.activePane === 0 ? restored.leftTabId : restored.rightTabId;
        onFocusSplitTab(focusId);
      }
      restoredOnceRef.current = true;
    } catch {
      restoredOnceRef.current = true;
    }
  }, [onFocusSplitTab, settings?.browserRestoreSession, tabs]);

  // Keep split state valid when tabs close or navigate to internal pages
  useEffect(() => {
    setSplitView((prev) => reconcileSplitView(prev, tabs));
  }, [tabs]);

  // Persist split state across restarts
  useEffect(() => {
    if (!shouldPersistBrowserSession(restoredOnceRef.current, settings?.browserRestoreSession)) {
      return;
    }
    const serialized = serializeSplitSession(splitView, tabs);
    if (serialized === lastPersistedRef.current) return;
    try {
      if (serialized !== null) localStorage.setItem(SPLIT_STATE_STORAGE_KEY, serialized);
      else localStorage.removeItem(SPLIT_STATE_STORAGE_KEY);
      lastPersistedRef.current = serialized;
    } catch {
      /* ignore storage errors */
    }
  }, [settings?.browserRestoreSession, splitView, tabs]);

  const openSplitWithTab = useCallback(
    (tabId: number, side: 'left' | 'right' = 'right'): boolean => {
      const dragged = tabs.find((t) => t.id === tabId);
      const anchorId =
        splitView !== null
          ? side === 'left'
            ? splitView.rightTabId
            : splitView.leftTabId
          : activeTabId;
      const anchor = tabs.find((t) => t.id === anchorId);

      if (!dragged || !anchor || dragged.id === anchor.id) return false;
      if (!isWebTabForSplit(dragged) || !isWebTabForSplit(anchor)) {
        showHud(t('browser.hud.splitWebOnly'));
        return false;
      }

      const next: SplitViewState =
        side === 'left'
          ? {
              leftTabId: dragged.id,
              rightTabId: anchor.id,
              activePane: 0,
              ratio: splitView?.ratio ?? 0.5,
            }
          : {
              leftTabId: anchor.id,
              rightTabId: dragged.id,
              activePane: 1,
              ratio: splitView?.ratio ?? 0.5,
            };

      setSplitView(next);
      onFocusSplitTab(dragged.id);
      return true;
    },
    [activeTabId, onFocusSplitTab, showHud, splitView, tabs]
  );

  const focusPane = useCallback(
    (pane: 0 | 1) => {
      setSplitView((prev) => {
        if (!prev) return null;
        const targetId = pane === 0 ? prev.leftTabId : prev.rightTabId;
        onFocusSplitTab(targetId);
        return prev.activePane === pane ? prev : { ...prev, activePane: pane };
      });
    },
    [onFocusSplitTab]
  );

  const setRatio = useCallback((ratio: number) => {
    setSplitView((prev) => (prev ? { ...prev, ratio: clampSplitRatio(ratio) } : null));
  }, []);

  const swapPanes = useCallback(() => {
    setSplitView((prev) =>
      prev
        ? {
            ...prev,
            leftTabId: prev.rightTabId,
            rightTabId: prev.leftTabId,
            activePane: prev.activePane === 0 ? 1 : 0,
          }
        : null
    );
  }, []);

  const unsplit = useCallback(() => {
    setSplitView(null);
    showHud(t('browser.hud.splitClosed'));
  }, [showHud]);

  const handleTabDragMove = useCallback(
    (info: { tabId: number; clientX: number; clientY: number } | null) => {
      if (!info) {
        setSplitDropSide(null);
        return;
      }
      const rect = contentRef.current?.getBoundingClientRect();
      if (!rect) {
        setSplitDropSide(null);
        return;
      }
      const side = splitDropSideAt(rect, info.clientX, info.clientY);
      setSplitDropSide(side);
    },
    [contentRef]
  );

  const handleTabExternalDrop = useCallback(
    (tabId: number, clientX: number, clientY: number): boolean => {
      setSplitDropSide(null);
      const rect = contentRef.current?.getBoundingClientRect();
      if (!rect) return false;
      const side = splitDropSideAt(rect, clientX, clientY);
      if (!side) return false;
      return openSplitWithTab(tabId, side);
    },
    [contentRef, openSplitWithTab]
  );

  return {
    splitView,
    setSplitView,
    splitDropSide,
    isDraggingDivider,
    setIsDraggingDivider,
    openSplitWithTab,
    focusPane,
    setRatio,
    swapPanes,
    unsplit,
    handleTabDragMove,
    handleTabExternalDrop,
  };
}
