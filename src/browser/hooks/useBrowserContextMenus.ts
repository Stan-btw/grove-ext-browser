import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';
import {
  PAGE_CONTEXT_MENU_EVENT,
  type BrowserTabInfo,
  type PageContextMenuPayload,
} from '../../ui/browserBridge';
import { useI18n } from '@grove/ui';
import { isInternalBrowserUrl, pageContextMenuPosition } from '../browserUtils';
import { isWebTabForSplit, type SplitViewState } from '../splitLayout';
import { isProtectedTab, partitionTabs } from '../tabSections';
import type { BrowserBookmark } from '../components/TabBar';
import type { PageContextMenuActions } from '../components/PageContextMenu';
import { tabMenuTitle } from '../components/TabContextMenu';

export interface PageMenuState {
  x: number;
  y: number;
  payload: PageContextMenuPayload;
  seq: number;
  ready: boolean;
}

export interface TabMenuState {
  x: number;
  y: number;
  tab: BrowserTabInfo;
  seq: number;
  ready: boolean;
}

export interface UseBrowserContextMenusDeps {
  activeTabId: number | null;
  tabs: BrowserTabInfo[];
  currentUrl: string;
  displayTitle: string;
  bookmarks: BrowserBookmark[];
  contentRef: RefObject<HTMLDivElement | null>;
  isCompactMode: boolean;
  handleNewTab: (url?: string) => void;
  handleBack: () => void;
  handleForward: () => void;
  handleReload: () => void;
  handleReloadSkipCache: () => void;
  handleCloseTab: (tabId: number, options?: { force?: boolean }) => void;
  handleCloseTabs: (tabId: number, mode: 'others' | 'right') => void;
  handleSetTabPin: (
    tabId: number,
    pinned: boolean,
    essential: boolean,
    order?: number[],
    hudMessage?: string
  ) => void;
  splitView?: SplitViewState | null;
  onOpenSplitWithTab?: (tabId: number, side?: 'left' | 'right') => boolean;
  onUnsplit?: () => void;
  handleCopyText: (text: string, message?: string) => void;
  handleSearchSelection: (text: string) => void;
  cutPageSelection: (selectedText?: string) => void;
  handlePasteIntoPage: () => Promise<void>;
  toggleBookmarkFor: (url: string, title: string) => Promise<void>;
  handleFindInPage: () => void;
  handleToggleForceDark: () => Promise<void>;
  handlePrintPage: () => void;
  handleInspectElement: () => void;
  showHud: (msg: string) => void;
}

export function useBrowserContextMenus(deps: UseBrowserContextMenusDeps) {
  const { t } = useI18n();
  const {
    activeTabId,
    tabs,
    currentUrl,
    displayTitle,
    bookmarks,
    contentRef,
    isCompactMode,
    handleNewTab,
    handleBack,
    handleForward,
    handleReload,
    handleReloadSkipCache,
    handleCloseTab,
    handleCloseTabs,
    handleSetTabPin,
    splitView = null,
    onOpenSplitWithTab,
    onUnsplit,
    handleCopyText,
    handleSearchSelection,
    cutPageSelection,
    handlePasteIntoPage,
    toggleBookmarkFor,
    handleFindInPage,
    handleToggleForceDark,
    handlePrintPage,
    handleInspectElement,
    showHud,
  } = deps;

  const [pageMenu, setPageMenu] = useState<PageMenuState | null>(null);
  const [tabMenu, setTabMenu] = useState<TabMenuState | null>(null);
  const overlayMenuSeqRef = useRef(0);

  const closePageMenu = useCallback(() => setPageMenu(null), []);
  const closeTabMenu = useCallback(() => setTabMenu(null), []);

  const readWindowOrigin = useCallback(async () => {
    try {
      const win = getCurrentWindow();
      const [scale, position] = await Promise.all([win.scaleFactor(), win.innerPosition()]);
      const logical = position.toLogical(scale);
      return { x: logical.x, y: logical.y };
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;

    listen<PageContextMenuPayload>(PAGE_CONTEXT_MENU_EVENT, ({ payload }) => {
      if (!payload || typeof payload !== 'object') return;
      void (async () => {
        const origin = await readWindowOrigin();
        if (disposed) return;
        const rect = contentRef.current?.getBoundingClientRect() ?? null;
        const position = pageContextMenuPosition(payload, origin, rect, isCompactMode);
        const seq = ++overlayMenuSeqRef.current;
        setTabMenu(null);
        // Native NSMenu floats above child WKWebViews without overlay mode.
        setPageMenu({ ...position, payload, seq, ready: true });
      })();
    })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => {});

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [contentRef, isCompactMode, readWindowOrigin]);

  const handleTabContextMenu = useCallback((tab: BrowserTabInfo, x: number, y: number) => {
    const seq = ++overlayMenuSeqRef.current;
    setPageMenu(null);
    // Native NSMenu floats above child WKWebViews without overlay mode.
    setTabMenu({ tab, x, y, seq, ready: true });
  }, []);

  useEffect(() => {
    setPageMenu(null);
    setTabMenu(null);
  }, [activeTabId]);

  const pageMenuActions: PageContextMenuActions = {
    openLinkInNewTab: (url) => handleNewTab(url),
    openLinkExternally: (url) => {
      window.grove.openUrl(url).catch(() => {});
    },
    openImageInNewTab: (url) => handleNewTab(url),
    copy: handleCopyText,
    searchSelection: handleSearchSelection,
    cutSelection: () => cutPageSelection(pageMenu?.payload.selectionText),
    paste: () => {
      void handlePasteIntoPage();
    },
    goBack: handleBack,
    goForward: handleForward,
    reload: handleReload,
    reloadSkipCache: handleReloadSkipCache,
    copyPageUrl: () => {
      handleCopyText(pageMenu?.payload.pageUrl || currentUrl, t('browser.hud.pageUrlCopied'));
    },
    toggleBookmark: () => {
      const url = pageMenu?.payload.pageUrl || currentUrl;
      const title = pageMenu?.payload.pageTitle || displayTitle;
      void toggleBookmarkFor(url, title);
    },
    findInPage: handleFindInPage,
    toggleForceDark: () => {
      void handleToggleForceDark();
    },
    printPage: handlePrintPage,
    openPageExternally: () => {
      const url = pageMenu?.payload.pageUrl || currentUrl;
      if (url) window.grove.openUrl(url).catch(() => {});
    },
    inspectElement: handleInspectElement,
  };

  const pageMenuIsBookmarked = pageMenu
    ? bookmarks.some((bookmark) => bookmark.url === pageMenu.payload.pageUrl)
    : false;

  const orderedTabs = partitionTabs(tabs).ordered;
  const menuTab = tabMenu?.tab ?? null;
  const menuTabIndex = menuTab ? orderedTabs.findIndex((tab) => tab.id === menuTab.id) : -1;
  const activeTab = activeTabId !== null ? tabs.find((t) => t.id === activeTabId) : undefined;
  const menuTabInSplit = Boolean(
    menuTab &&
      splitView &&
      (splitView.leftTabId === menuTab.id || splitView.rightTabId === menuTab.id)
  );
  const menuTabCanSplit = Boolean(
    menuTab &&
      activeTab &&
      menuTab.id !== activeTab.id &&
      isWebTabForSplit(menuTab) &&
      isWebTabForSplit(activeTab)
  );

  const tabMenuState = menuTab
    ? {
        tab: menuTab,
        isBookmarked: bookmarks.some((bookmark) => bookmark.url === menuTab.url),
        hasOtherTabs: orderedTabs.some(
          (tab) => tab.id !== menuTab.id && !isProtectedTab(tab)
        ),
        hasTabsToRight:
          menuTabIndex >= 0 &&
          orderedTabs.slice(menuTabIndex + 1).some((tab) => !isProtectedTab(tab)),
        canReload: !isInternalBrowserUrl(menuTab.url) && menuTab.url !== 'about:blank',
        canSplit: menuTabCanSplit,
        isInSplit: menuTabInSplit,
      }
    : null;

  const tabMenuActions = {
    duplicate: () => {
      if (menuTab) handleNewTab(menuTab.url);
    },
    togglePin: () => {
      if (!menuTab) return;
      if (menuTab.essential) {
        handleSetTabPin(menuTab.id, true, false, undefined, t('browser.hud.movedToPinned'));
      } else if (menuTab.pinned) {
        handleSetTabPin(menuTab.id, false, false, undefined, t('browser.hud.tabUnpinned'));
      } else {
        handleSetTabPin(menuTab.id, true, false, undefined, t('browser.hud.tabPinned'));
      }
    },
    toggleEssential: () => {
      if (!menuTab) return;
      if (menuTab.essential) {
        handleSetTabPin(menuTab.id, false, false, undefined, t('browser.hud.removedFromEssentials'));
      } else {
        handleSetTabPin(menuTab.id, false, true, undefined, t('browser.hud.addedToEssentials'));
      }
    },
    toggleSplit:
      onOpenSplitWithTab || onUnsplit
        ? () => {
            if (!menuTab) return;
            if (menuTabInSplit) onUnsplit?.();
            else onOpenSplitWithTab?.(menuTab.id, 'right');
          }
        : undefined,
    reload: () => {
      if (!menuTab) return;
      window.grove.browser.reload(menuTab.id).catch(() => {});
      showHud(t('browser.hud.tabReloaded'));
    },
    reloadSkipCache: () => {
      if (!menuTab) return;
      window.grove.browser.reloadSkipCache(menuTab.id).catch(() => {});
      showHud(t('browser.hud.forceReloaded'));
    },
    copyUrl: () => {
      if (menuTab) handleCopyText(menuTab.url, t('browser.hud.urlCopied'));
    },
    copyTitle: () => {
      if (menuTab) handleCopyText(tabMenuTitle(menuTab), t('browser.hud.titleCopied'));
    },
    toggleBookmark: () => {
      if (menuTab) void toggleBookmarkFor(menuTab.url, tabMenuTitle(menuTab));
    },
    close: () => {
      if (menuTab) handleCloseTab(menuTab.id, { force: Boolean(menuTab.essential) });
    },
    closeOthers: () => {
      if (menuTab) handleCloseTabs(menuTab.id, 'others');
    },
    closeToRight: () => {
      if (menuTab) handleCloseTabs(menuTab.id, 'right');
    },
    inspect: () => {
      if (menuTab) window.grove.browser?.toggleDevtools?.(menuTab.id).catch(() => {});
    },
  };

  return {
    pageMenu,
    tabMenu,
    closePageMenu,
    closeTabMenu,
    handleTabContextMenu,
    pageMenuActions,
    pageMenuIsBookmarked,
    tabMenuState,
    tabMenuActions,
  };
}
