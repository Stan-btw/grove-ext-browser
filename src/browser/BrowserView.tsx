import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@grove/ui';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  Bookmark,
  Clock,
  Globe,
  Moon,
  PanelLeft,
  Plus,
  Settings,
} from 'lucide-react';
import { WindowQuickSearch } from '../ui/WindowQuickSearch';
import type { QuickSearchItem } from '../ui/quickSearchModel';
import type { GroveSettings } from '../types';
import type { BrowserTabInfo } from '../ui/browserBridge';
import { useApplyTheme } from '../ui/useApplyTheme';
import { useViewportWidth } from './useViewportWidth';
import { useBrowserShortcuts } from './useBrowserShortcuts';
import { TabBar } from './components/TabBar';
import { BrowserHeader } from './components/BrowserHeader';
import { BrowserPreferencesView } from './components/BrowserPreferencesView';
import { BrowserHomeView } from './components/BrowserHomeView';
import { BrowserHistoryView } from './components/BrowserHistoryView';
import { BrowserShortcutsModal } from './components/BrowserShortcutsModal';
import { PageContextMenu } from './components/PageContextMenu';
import { SplitPaneChrome } from './components/SplitPaneChrome';
import { TabContextMenu } from './components/TabContextMenu';
import { buildBrowserActionMenuEntries } from './components/BrowserActionIcon';
import {
  extractDomain,
  faviconHost,
  formatDisplayUrl,
  internalPageTitle,
  isInternalBrowserUrl,
  isNewTabUrl,
  isPreferencesUrl,
  isSecure,
  newTabUrl,
  normalizeUrl,
  shouldUseCompactLayout,
  type PendingNavigation,
} from './browserUtils';
import {
  isCompactDismissInsideSidebar,
  useBrowserCompactMode,
} from './hooks/useBrowserCompactMode';
import { useBrowserNativeSync } from './hooks/useBrowserNativeSync';
import { useBrowserTabs } from './hooks/useBrowserTabs';
import { useBrowserPageActions } from './hooks/useBrowserPageActions';
import { useBrowserContextMenus } from './hooks/useBrowserContextMenus';
import { useBrowserExtensionActions } from './hooks/useBrowserExtensionActions';
import { useBrowserSplitView } from './hooks/useBrowserSplitView';
import { partitionTabs } from './tabSections';

export {
  normalizeUrl,
  extractDomain,
  formatDisplayUrl,
  isSecure,
  isPreferencesUrl,
  isNewTabUrl,
  isInternalBrowserUrl,
  newTabUrl,
  internalPageTitle,
  faviconHost,
  isCompactDismissInsideSidebar,
};

export function BrowserView({ embedded = false }: { embedded?: boolean } = {}) {
  useApplyTheme();
  const { t } = useI18n();

  const params = new URLSearchParams(window.location.search);
  const explicitUrl = params.get('url');
  const initialUrl = explicitUrl || 'about:newtab';

  const viewportWidth = useViewportWidth();
  const isNarrow = viewportWidth < 760;
  const isVeryNarrow = viewportWidth < 560;

  const [settings, setSettings] = useState<GroveSettings | null>(null);
  const [tabs, setTabs] = useState<BrowserTabInfo[]>([]);
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;

  const [activeTabId, setActiveTabId] = useState<number | null>(null);
  const activeTabIdRef = useRef(activeTabId);
  activeTabIdRef.current = activeTabId;

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentUrl, setCurrentUrl] = useState(initialUrl);
  const currentUrlRef = useRef(currentUrl);
  currentUrlRef.current = currentUrl;

  const [displayTitle, setDisplayTitle] = useState('');
  const [inputValue, setInputValue] = useState(initialUrl);
  const [inputFocused, setInputFocused] = useState(false);
  const inputFocusedRef = useRef(inputFocused);
  inputFocusedRef.current = inputFocused;

  const [isLoading, setIsLoading] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [hudMessage, setHudMessage] = useState<string | null>(null);
  const hudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRecordedUrlRef = useRef('');
  const pendingNavigationRef = useRef<PendingNavigation | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const showHud = useCallback((msg: string) => {
    if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    setHudMessage(msg);
    hudTimerRef.current = setTimeout(() => setHudMessage(null), 1800);
  }, []);

  const recordVisit = useCallback((url: string, title?: string) => {
    if (!/^https?:\/\//i.test(url)) return;
    if (lastRecordedUrlRef.current === url) return;
    lastRecordedUrlRef.current = url;
    window.grove.browser?.recordVisit?.(url, title || extractDomain(url))?.catch(() => {});
  }, []);

  // Full renderer pages own the viewport (native WKWebView is hidden and
  // main_wv stays full-window). Preferences and history borrow the standard
  // chrome, while `about:newtab` honors Zen Compact Mode with a floating sidebar.
  const showContentOverlay = isInternalBrowserUrl(currentUrl) || historyOpen;
  const forceStandardChrome = isPreferencesUrl(currentUrl) || historyOpen;

  const compact = useBrowserCompactMode({
    showContentOverlay,
    shortcutsModalOpen: shortcutsModalOpen || quickSearchOpen,
    showHud,
  });

  const compactLayout = shouldUseCompactLayout(compact.isCompactMode, forceStandardChrome);
  const compactNewTab = compactLayout && isNewTabUrl(currentUrl) && !historyOpen;
  // Keep the focus helper stable: it is threaded into `handleNewTab`, whose
  // `NEW_TAB_URL_EVENT` subscription would otherwise be torn down on every
  // render because the compact hook returns a fresh object.
  const compactRef = useRef(compact);
  compactRef.current = compact;
  const compactLayoutRef = useRef(compactLayout);
  compactLayoutRef.current = compactLayout;

  const handleFocusSearch = useCallback(() => {
    const compactState = compactRef.current;
    if (compactLayoutRef.current) {
      compactState.handleCompactHoverEnter();
      compactState.setSearchFocusedTrigger((prev) => !prev);
    } else {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, []);

  const requestOmnibarFocus = useCallback(() => {
    // Wait for React to mount the home hub / reveal the compact sidebar before
    // moving focus, otherwise the newly opened tab's hidden webview or an
    // unmounted input swallows it.
    window.requestAnimationFrame(() => handleFocusSearch());
  }, [handleFocusSearch]);

  const tabOps = useBrowserTabs({
    explicitUrl,
    tabs,
    activeTabId,
    currentUrl,
    currentUrlRef,
    pendingNavigationRef,
    isLoading,
    canGoBack,
    canGoForward,
    settings,
    setTabs,
    setActiveTabId,
    setCurrentUrl,
    setInputValue,
    setDisplayTitle,
    setCanGoBack,
    setCanGoForward,
    setIsLoading,
    setHistoryOpen,
    recordVisit,
    showHud,
    onNewTabCreated: requestOmnibarFocus,
  });

  const pageActions = useBrowserPageActions({
    activeTabId,
    currentUrl,
    displayTitle,
    inputFocused,
    inputValue,
    inputRef,
    settings,
    handleNavigate: tabOps.handleNavigate,
    handleNewTab: tabOps.handleNewTab,
    showHud,
  });

  const focusSplitTab = useCallback(
    (tabId: number) => {
      const target = tabsRef.current.find((t) => t.id === tabId);
      setActiveTabId(tabId);
      if (target) {
        currentUrlRef.current = target.url;
        setCurrentUrl(target.url);
        setInputValue(target.url);
        setDisplayTitle(
          internalPageTitle(target.url, t) || target.title || extractDomain(target.url)
        );
        setCanGoBack(target.can_go_back);
        setCanGoForward(target.can_go_forward);
        setIsLoading(target.is_loading);
      }
    },
    [t]
  );

  const split = useBrowserSplitView({
    tabs,
    activeTabId,
    settings,
    contentRef,
    onFocusSplitTab: focusSplitTab,
    showHud,
  });

  const handleSelectTabWithSplit = useCallback(
    (tabId: number) => {
      if (split.splitView) {
        if (tabId === split.splitView.leftTabId) {
          split.focusPane(0);
          return;
        }
        if (tabId === split.splitView.rightTabId) {
          split.focusPane(1);
          return;
        }
        split.setSplitView(null);
      }
      tabOps.handleSelectTab(tabId);
    },
    [split, tabOps]
  );

  const [keychainMenuOpen, setKeychainMenuOpen] = useState(false);
  const [overlaySyncState, setOverlaySyncState] = useState({
    shieldMenuOpen: false,
    overlayMenuOpen: false,
  });
  const suggestionsOpen = inputFocused && pageActions.suggestions.length > 0;
  const overlayMode =
    quickSearchOpen ||
    shortcutsModalOpen ||
    keychainMenuOpen ||
    Boolean(hudMessage) ||
    Boolean(split.splitDropSide) ||
    split.isDraggingDivider ||
    overlaySyncState.overlayMenuOpen ||
    (!compact.isCompactMode && (overlaySyncState.shieldMenuOpen || suggestionsOpen));

  const native = useBrowserNativeSync({
    tabsRef,
    activeTabId,
    activeTabIdRef,
    currentUrl,
    currentUrlRef,
    inputFocusedRef,
    pendingNavigationRef,
    contentRef,
    isLoading,
    sidebarOpen,
    effectiveCompact: compact.effectiveCompact,
    isExpandedInCompact: compact.isExpandedInCompact,
    compactSidebarWidth: compact.compactSidebarWidth,
    isResizingCompact: compact.isResizingCompact,
    showContentOverlay,
    viewportWidth,
    overlayMode,
    splitView: compactLayout ? null : split.splitView,
    setSettings,
    setSidebarOpen,
    setTabs,
    setActiveTabId,
    setCurrentUrl,
    setInputValue,
    setDisplayTitle,
    setCanGoBack,
    setCanGoForward,
    setIsLoading,
    recordVisit,
    showHud,
  });

  const extActions = useBrowserExtensionActions();

  const menus = useBrowserContextMenus({
    activeTabId,
    tabs,
    currentUrl,
    displayTitle,
    bookmarks: pageActions.bookmarks,
    contentRef,
    isCompactMode: compact.isCompactMode,
    handleNewTab: tabOps.handleNewTab,
    handleBack: tabOps.handleBack,
    handleForward: tabOps.handleForward,
    handleReload: tabOps.handleReload,
    handleReloadSkipCache: tabOps.handleReloadSkipCache,
    handleCloseTab: tabOps.handleCloseTab,
    handleCloseTabs: tabOps.handleCloseTabs,
    handleSetTabPin: tabOps.handleSetTabPin,
    splitView: split.splitView,
    onOpenSplitWithTab: split.openSplitWithTab,
    onUnsplit: split.unsplit,
    handleCopyText: pageActions.handleCopyText,
    handleSearchSelection: pageActions.handleSearchSelection,
    cutPageSelection: pageActions.cutPageSelection,
    handlePasteIntoPage: pageActions.handlePasteIntoPage,
    toggleBookmarkFor: pageActions.toggleBookmarkFor,
    handleFindInPage: pageActions.handleFindInPage,
    handleToggleForceDark: native.handleToggleForceDark,
    handlePrintPage: pageActions.handlePrintPage,
    handleInspectElement: pageActions.handleInspectElement,
    showHud,
  });

  const toolbarActions = useMemo(
    () =>
      extActions.getToolbarActions({
        url: currentUrl,
        title: displayTitle,
        notify: showHud,
        openInNewTab: tabOps.handleNewTab,
      }),
    [extActions, currentUrl, displayTitle, showHud, tabOps.handleNewTab]
  );

  const pageMenuExtensionItems = useMemo(() => {
    if (!menus.pageMenu?.ready) return [];
    const payload = menus.pageMenu.payload;
    const ctx = {
      url: payload.pageUrl || currentUrl,
      title: displayTitle,
      linkUrl: payload.linkUrl,
      imageUrl: payload.imageUrl,
      selectionText: payload.selectionText,
      notify: showHud,
      openInNewTab: tabOps.handleNewTab,
    };
    return buildBrowserActionMenuEntries(
      extActions.getActionsFor('page-menu', ctx),
      ctx,
      extActions.refreshActionStates
    );
  }, [menus.pageMenu, currentUrl, displayTitle, showHud, tabOps.handleNewTab, extActions]);

  const tabMenuExtensionItems = useMemo(() => {
    if (!menus.tabMenu?.ready || !menus.tabMenuState) return [];
    const tab = menus.tabMenuState.tab;
    const ctx = {
      url: tab.url,
      title: tab.title,
      notify: showHud,
      openInNewTab: tabOps.handleNewTab,
    };
    return buildBrowserActionMenuEntries(
      extActions.getActionsFor('tab-menu', ctx),
      ctx,
      extActions.refreshActionStates
    );
  }, [menus.tabMenu, menus.tabMenuState, showHud, tabOps.handleNewTab, extActions]);

  // Native NSMenu floats above child WKWebViews without overlay mode.
  const overlayMenuOpen = false;
  useEffect(() => {
    setOverlaySyncState((prev) =>
      prev.shieldMenuOpen === native.shieldMenuOpen && prev.overlayMenuOpen === overlayMenuOpen
        ? prev
        : { shieldMenuOpen: native.shieldMenuOpen, overlayMenuOpen }
    );
  }, [native.shieldMenuOpen, overlayMenuOpen]);

  const compactViewportRef = useRef(viewportWidth);
  if (!overlayMenuOpen) compactViewportRef.current = viewportWidth;
  const sidebarViewportWidth =
    compact.isCompactMode && overlayMenuOpen ? compactViewportRef.current : viewportWidth;

  // Close keychain popover on outside click, Escape, or tab switch
  useEffect(() => {
    setKeychainMenuOpen(false);
  }, [activeTabId, currentUrl]);

  useEffect(() => {
    if (!keychainMenuOpen) return;
    const onPointerDown = () => setKeychainMenuOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setKeychainMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [keychainMenuOpen]);

  // Escape closes history panel or quick search
  useEffect(() => {
    if (!historyOpen && !quickSearchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (quickSearchOpen) setQuickSearchOpen(false);
      else setHistoryOpen(false);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [historyOpen, quickSearchOpen]);

  const handleGoHistory = useCallback(() => setHistoryOpen((open) => !open), []);

  const handleToggleSidebar = useCallback(() => {
    if (compact.isCompactMode) compact.handleToggleCompactPin();
    else setSidebarOpen((prev) => !prev);
  }, [compact]);

  const handleToggleFullScreen = useCallback(() => {
    try {
      const win = getCurrentWindow();
      win
        .isFullscreen()
        .then((isFull) => win.setFullscreen(!isFull))
        .catch(() => {});
    } catch {
      /* ignore */
    }
  }, []);

  const handleToggleShortcutsHelp = useCallback(() => setShortcutsModalOpen((prev) => !prev), []);

  useBrowserShortcuts({
    onNewTab: () => tabOps.handleNewTab(),
    onCloseTab: () => {
      if (activeTabId !== null) tabOps.handleCloseTab(activeTabId);
    },
    onRestoreClosedTab: tabOps.handleReopenClosedTab,
    onDuplicateTab: tabOps.handleDuplicateTab,
    onTogglePinTab: tabOps.handleTogglePinActiveTab,
    onNextTab: tabOps.handleNextTab,
    onPrevTab: tabOps.handlePrevTab,
    onSelectTabByIndex: tabOps.handleSelectTabByIndex,
    onSelectLastTab: tabOps.handleSelectLastTab,
    onCloseWindow: tabOps.handleCloseWindow,
    onBack: tabOps.handleBack,
    onForward: tabOps.handleForward,
    onReload: (skipCache) => (skipCache ? tabOps.handleReloadSkipCache() : tabOps.handleReload()),
    onStop: tabOps.handleStopLoading,
    onGoHome: tabOps.handleGoHome,
    onGoHistory: handleGoHistory,
    onFocusSearch: handleFocusSearch,
    onToggleQuickSearch: () => setQuickSearchOpen((prev) => !prev),
    onFindInPage: pageActions.handleFindInPage,
    onFindNext: () => pageActions.executeFind(true),
    onFindPrev: () => pageActions.executeFind(false),
    onToggleCompactMode: compact.handleToggleCompactMode,
    onToggleSidebar: handleToggleSidebar,
    onToggleFullScreen: handleToggleFullScreen,
    onZoomIn: pageActions.handleZoomIn,
    onZoomOut: pageActions.handleZoomOut,
    onResetZoom: pageActions.handleResetZoom,
    onToggleForceDark: native.handleToggleForceDark,
    onCopyUrl: pageActions.handleCopyUrlWithHud,
    onCopyUrlMarkdown: pageActions.handleCopyUrlMarkdown,
    onPrintPage: pageActions.handlePrintPage,
    onBookmarkPage: pageActions.handleToggleBookmark,
    onToggleDevtools: pageActions.handleToggleDevtools,
    onOpenPreferences: tabOps.handleOpenPreferences,
    onToggleShortcutsHelp: handleToggleShortcutsHelp,
  });

  const quickSearchItems = useMemo<QuickSearchItem[]>(() => {
    const actionItems: QuickSearchItem[] = [
      {
        id: 'browser-new-tab',
        label: 'Nouvel onglet',
        shortcut: '⌘T',
        group: 'Actions Navigateur',
        icon: <Plus size={14} />,
        onSelect: () => tabOps.handleNewTab(),
      },
      {
        id: 'browser-toggle-sidebar',
        label: sidebarOpen ? 'Masquer la barre latérale' : 'Afficher la barre latérale',
        shortcut: '⌘B',
        group: 'Actions Navigateur',
        icon: <PanelLeft size={14} />,
        onSelect: handleToggleSidebar,
      },
      {
        id: 'browser-history',
        label: 'Historique de navigation',
        shortcut: '⌘Y',
        group: 'Actions Navigateur',
        icon: <Clock size={14} />,
        onSelect: handleGoHistory,
      },
      {
        id: 'browser-dark',
        label: native.isForceDark ? 'Désactiver le mode sombre forcé' : 'Forcer le mode sombre',
        shortcut: '⌥⌘D',
        group: 'Actions Navigateur',
        icon: <Moon size={14} />,
        onSelect: () => void native.handleToggleForceDark(),
      },
      {
        id: 'browser-settings',
        label: 'Préférences du navigateur',
        shortcut: '⌘,',
        group: 'Actions Navigateur',
        icon: <Settings size={14} />,
        onSelect: tabOps.handleOpenPreferences,
      },
    ];

    const tabItems: QuickSearchItem[] = partitionTabs(tabs).ordered.map((tab, index) => ({
      id: `browser-tab-${tab.id}`,
      label: tab.title && tab.title !== 'New Tab' ? tab.title : extractDomain(tab.url),
      subtitle: tab.url,
      badge:
        tab.id === activeTabId
          ? 'Actif'
          : tab.essential
            ? 'Essentiel'
            : tab.pinned
              ? 'Épinglé'
              : index < 8
                ? `⌘${index + 1}`
                : undefined,
      group: 'Onglets ouverts',
      icon: <Globe size={14} />,
      onSelect: () => tabOps.handleSelectTab(tab.id),
    }));

    const bookmarkItems: QuickSearchItem[] = pageActions.bookmarks.map((bm) => ({
      id: `browser-bm-${bm.id}`,
      label: bm.title || extractDomain(bm.url),
      subtitle: bm.url,
      group: 'Favoris',
      icon: <Bookmark size={14} />,
      onSelect: () => tabOps.handleNavigate(bm.url),
    }));

    return [...actionItems, ...tabItems, ...bookmarkItems];
  }, [
    activeTabId,
    handleGoHistory,
    handleToggleSidebar,
    native,
    pageActions.bookmarks,
    sidebarOpen,
    tabOps,
    tabs,
  ]);

  return (
    <div
      onContextMenu={(e) => {
        const target = e.target as HTMLElement | null;
        const isEditable =
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          Boolean(target?.isContentEditable);
        if (!isEditable) {
          e.preventDefault();
        }
      }}
      className={`flex ${embedded ? 'h-full w-full' : 'h-screen w-screen'} flex-col overflow-hidden text-foreground font-sans select-none ${
        embedded || (compactLayout && !compactNewTab) || overlayMode ? 'bg-transparent' : 'grove-glass-window'
      } ${embedded || (compactLayout && !compactNewTab) ? '' : 'rounded-[var(--radius-window,16px)]'}`}
    >
      {!compactLayout && (
        <BrowserHeader
          hideTrafficLights={embedded}
          isNarrow={isNarrow}
          isVeryNarrow={isVeryNarrow}
          overlayMode={overlayMode}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          isCompactMode={compact.isCompactMode}
          onToggleCompactMode={compact.handleToggleCompactMode}
          canGoBack={canGoBack}
          canGoForward={canGoForward}
          isLoading={isLoading}
          onBack={tabOps.handleBack}
          onForward={tabOps.handleForward}
          onReload={tabOps.handleReload}
          currentUrl={currentUrl}
          inputRef={inputRef}
          inputValue={inputValue}
          setInputValue={setInputValue}
          inputFocused={inputFocused}
          setInputFocused={setInputFocused}
          suggestions={pageActions.suggestions}
          setSuggestions={pageActions.setSuggestions}
          activeSuggestion={pageActions.activeSuggestion}
          setActiveSuggestion={pageActions.setActiveSuggestion}
          onSelectSuggestion={pageActions.handleSelectSuggestion}
          onNavigate={tabOps.handleNavigate}
          adblockEnabled={native.adblockEnabled}
          shieldMenuOpen={native.shieldMenuOpen}
          setShieldMenuOpen={native.setShieldMenuOpen}
          keychainMenuOpen={keychainMenuOpen}
          setKeychainMenuOpen={setKeychainMenuOpen}
          onShowHud={showHud}
          onToggleAdblock={() => void native.handleToggleAdblock()}
          onOpenPreferences={tabOps.handleOpenPreferences}
          isCurrentBookmarked={pageActions.isCurrentBookmarked}
          onToggleBookmark={pageActions.handleToggleBookmark}
          toolbarActions={toolbarActions}
          isForceDark={native.isForceDark}
          onToggleForceDark={() => void native.handleToggleForceDark()}
          onOpenExternal={pageActions.handleOpenExternal}
          onNewTab={() => tabOps.handleNewTab()}
          shortcutsModalOpen={shortcutsModalOpen}
          onOpenShortcuts={() => setShortcutsModalOpen(true)}
          findInPageOpen={pageActions.findInPageOpen}
          findInputRef={pageActions.findInputRef}
          findQuery={pageActions.findQuery}
          setFindQuery={pageActions.setFindQuery}
          onExecuteFind={pageActions.executeFind}
          onCloseFind={pageActions.handleCloseFind}
          showProgress={native.showProgress}
          progress={native.progress}
        />
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <TabBar
          tabs={tabs}
          activeTabId={activeTabId}
          onSelectTab={handleSelectTabWithSplit}
          onCloseTab={tabOps.handleCloseTab}
          onNewTab={() => tabOps.handleNewTab()}
          onTabContextMenu={menus.handleTabContextMenu}
          onReorderTabs={tabOps.handleReorderTabs}
          onSetTabPin={tabOps.handleSetTabPin}
          onTabDragMove={split.handleTabDragMove}
          onTabExternalDrop={split.handleTabExternalDrop}
          isOpen={compactLayout || (compact.isCompactMode && showContentOverlay) ? true : sidebarOpen}
          viewportWidth={sidebarViewportWidth}
          overlayMode={overlayMode}
          bookmarks={pageActions.bookmarks}
          onSelectBookmark={(url) => tabOps.handleNavigate(url)}
          onRemoveBookmark={(url) => {
            window.grove.browser?.removeBookmark?.(url).then(pageActions.refreshBookmarks).catch(() => {});
          }}
          onOpenSettings={tabOps.handleOpenPreferences}
          compactMode={compactLayout}
          compactFloating={compactNewTab}
          compactPinned={compact.compactPinned}
          onToggleCompactPin={compact.handleToggleCompactPin}
          isCompactRevealed={compact.isCompactRevealed}
          isCompactHiding={compact.isCompactHiding}
          compactSidebarWidth={compact.compactSidebarWidth}
          isResizingCompact={compact.isResizingCompact}
          onCompactResizeStart={compact.handleCompactResizeStart}
          onCompactResizeChange={compact.handleCompactResizeChange}
          onCompactResizeEnd={compact.handleCompactResizeEnd}
          onCompactResizeReset={compact.handleCompactResizeReset}
          onCompactHoverEnter={compact.handleCompactHoverEnter}
          onCompactHoverLeave={compact.handleCompactHoverLeave}
          searchFocusedTrigger={compact.searchFocusedTrigger}
          canGoBack={canGoBack}
          canGoForward={canGoForward}
          isLoading={isLoading}
          onGoBack={tabOps.handleBack}
          onGoForward={tabOps.handleForward}
          onReload={tabOps.handleReload}
          currentUrl={currentUrl}
          onNavigate={tabOps.handleNavigate}
          onToggleCompactMode={compact.handleToggleCompactMode}
          onToggleForceDark={() => void native.handleToggleForceDark()}
          isForceDark={native.isForceDark}
          toolbarActions={toolbarActions}
          adblockEnabled={native.adblockEnabled}
          onToggleAdblock={() => void native.handleToggleAdblock()}
          onOpenShortcuts={handleToggleShortcutsHelp}
          progress={native.progress}
          showProgress={native.showProgress}
          findInPageOpen={pageActions.findInPageOpen}
          findQuery={pageActions.findQuery}
          onFindQueryChange={(q) => {
            pageActions.setFindQuery(q);
            if (q) {
              const script = `window.find(${JSON.stringify(q)}, false, false, true, false, true, false);`;
              window.grove.browser?.evalActive?.(script).catch(() => {});
            }
          }}
          onFindNext={() => pageActions.executeFind(true)}
          onFindPrev={() => pageActions.executeFind(false)}
          onCloseFind={pageActions.handleCloseFind}
          onOpenQuickSearch={() => setQuickSearchOpen(true)}
          onToggleSidebar={handleToggleSidebar}
          hideTrafficLights={embedded}
        />

        <div
          ref={contentRef}
          onMouseEnter={() => {
            if (compactLayout && !compact.compactPinned) compact.handleCompactHoverLeave();
          }}
          className={
            compactLayout && !compactNewTab
              ? 'hidden'
              : compactNewTab
                ? 'relative min-h-0 flex-1 overflow-hidden bg-background'
                : `relative mb-2 mr-2 min-h-0 flex-1 overflow-hidden transition-[margin] duration-200 ease-out ${
                    sidebarOpen ? 'ml-0' : 'ml-2'
                  } ${
                    overlayMode
                      ? 'border-transparent bg-transparent shadow-none'
                      : 'grove-window-sheet rounded-[12px] bg-background'
                  }`
          }
        >
          {compactNewTab && (
            <div
              data-tauri-drag-region
              className="absolute inset-x-0 top-0 z-10 h-6"
              aria-hidden="true"
            />
          )}
          {!showContentOverlay && (
            <SplitPaneChrome
              splitView={split.splitView}
              leftTab={
                split.splitView
                  ? tabs.find((t) => t.id === split.splitView?.leftTabId)
                  : undefined
              }
              rightTab={
                split.splitView
                  ? tabs.find((t) => t.id === split.splitView?.rightTabId)
                  : undefined
              }
              splitDropSide={split.splitDropSide}
              isDraggingDivider={split.isDraggingDivider}
              onFocusPane={split.focusPane}
              onRatioChange={split.setRatio}
              onDividerDragChange={split.setIsDraggingDivider}
              onSwapPanes={split.swapPanes}
              onUnsplit={split.unsplit}
            />
          )}
          {isNewTabUrl(currentUrl) && !historyOpen && (
            <BrowserHomeView
              userName={settings?.userName}
              bookmarks={pageActions.bookmarks}
              onNavigate={(url) => tabOps.handleNavigate(url)}
              onOpenInNewTab={(url) => tabOps.handleNewTab(url)}
              onOpenHistory={() => setHistoryOpen(true)}
              onOpenPreferences={tabOps.handleOpenPreferences}
              onFocusOmnibar={handleFocusSearch}
            />
          )}
          {isPreferencesUrl(currentUrl) && !historyOpen && (
            <BrowserPreferencesView onNavigate={(url) => tabOps.handleNavigate(url)} />
          )}
          {historyOpen && (
            <BrowserHistoryView
              onNavigate={(url) => tabOps.handleNavigate(url)}
              onOpenInNewTab={(url) => tabOps.handleNewTab(url)}
              onClose={() => setHistoryOpen(false)}
            />
          )}
        </div>
      </div>

      {hudMessage && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl border border-border/80 bg-card/95 px-4 py-2 shadow-2xl backdrop-blur-md text-xs font-medium text-foreground animate-in fade-in-0 zoom-in-95 duration-150 pointer-events-none">
          <span>{hudMessage}</span>
        </div>
      )}

      {menus.pageMenu?.ready && (
        <PageContextMenu
          x={menus.pageMenu.x}
          y={menus.pageMenu.y}
          payload={menus.pageMenu.payload}
          state={{
            canGoBack,
            canGoForward,
            isBookmarked: menus.pageMenuIsBookmarked,
            isForceDark: native.isForceDark,
          }}
          actions={menus.pageMenuActions}
          extensionMenuItems={pageMenuExtensionItems}
          onClose={menus.closePageMenu}
        />
      )}
      {menus.tabMenu?.ready && menus.tabMenuState && (
        <TabContextMenu
          x={menus.tabMenu.x}
          y={menus.tabMenu.y}
          state={menus.tabMenuState}
          actions={menus.tabMenuActions}
          extensionMenuItems={tabMenuExtensionItems}
          onClose={menus.closeTabMenu}
        />
      )}

      <BrowserShortcutsModal
        isOpen={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
      />

      <WindowQuickSearch
        items={quickSearchItems}
        open={quickSearchOpen}
        onOpenChange={setQuickSearchOpen}
        shortcutEnabled={false}
        placeholder="Rechercher un onglet, favori ou saisir une URL…"
        footerLabel="Navigateur · ⌘K"
        onSubmitRawQuery={(raw) => tabOps.handleNavigate(raw)}
        submitRawQueryLabel={(raw) => `Ouvrir ou rechercher « ${raw} »`}
      />
    </div>
  );
}
