import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { useI18n } from '@grove/ui';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';
import type { GroveSettings } from '../../types';
import { NEW_TAB_URL_EVENT, type BrowserTabInfo } from '../../ui/browserBridge';
import {
  extractDomain,
  internalPageTitle,
  isInternalBrowserUrl,
  isPreferencesUrl,
  newTabUrl,
  normalizeUrl,
  shouldPersistBrowserSession,
  type ClosedTabRecord,
  type PendingNavigation,
} from '../browserUtils';
import {
  ESSENTIALS_STORAGE_KEY,
  SESSION_TABS_STORAGE_KEY,
  isProtectedTab,
  mergeRestoredTabs,
  parsePersistedTabs,
  partitionTabs,
  serializeEssentials,
  serializeSessionTabs,
} from '../tabSections';

export interface UseBrowserTabsDeps {
  explicitUrl: string | null;
  tabs: BrowserTabInfo[];
  activeTabId: number | null;
  currentUrl: string;
  currentUrlRef: RefObject<string>;
  pendingNavigationRef: RefObject<PendingNavigation | null>;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  settings: GroveSettings | null;
  setTabs: Dispatch<SetStateAction<BrowserTabInfo[]>>;
  setActiveTabId: Dispatch<SetStateAction<number | null>>;
  setCurrentUrl: Dispatch<SetStateAction<string>>;
  setInputValue: Dispatch<SetStateAction<string>>;
  setDisplayTitle: Dispatch<SetStateAction<string>>;
  setCanGoBack: Dispatch<SetStateAction<boolean>>;
  setCanGoForward: Dispatch<SetStateAction<boolean>>;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  setHistoryOpen: Dispatch<SetStateAction<boolean>>;
  recordVisit: (url: string, title?: string) => void;
  showHud: (msg: string) => void;
  /** Called after a user-initiated new tab so the omnibar can take focus. */
  onNewTabCreated?: () => void;
}

export function useBrowserTabs(deps: UseBrowserTabsDeps) {
  const { t } = useI18n();
  const {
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
    onNewTabCreated,
  } = deps;

  const sessionHydratedRef = useRef(false);
  const lastPersistedSessionRef = useRef<string | null>(null);
  const lastPersistedEssentialsRef = useRef<string | null>(null);
  const recentlyClosedTabsRef = useRef<ClosedTabRecord[]>([]);

  const refreshTabs = useCallback(() => {
    window.grove.browser
      .listTabs()
      .then((list) => setTabs(list))
      .catch(() => {});
  }, [setTabs]);

  // Attach to live tabs or restore previous session on mount
  useEffect(() => {
    let cancelled = false;

    const initTabs = async () => {
      try {
        const existing = await window.grove.browser.listTabs().catch(() => []);
        if (cancelled) return;
        if (existing && existing.length > 0) {
          setTabs(existing);
          const backendActiveId = await window.grove.browser.getActiveTab?.().catch(() => null);
          const active = existing.find((t) => t.id === backendActiveId) ?? existing[0];
          if (active.is_loading) {
            pendingNavigationRef.current = { url: active.url, at: Date.now() };
          }
          setActiveTabId(active.id);
          setCurrentUrl(active.url);
          setDisplayTitle(
            internalPageTitle(active.url, t) || active.title || extractDomain(active.url)
          );
          setCanGoBack(active.can_go_back);
          setCanGoForward(active.can_go_forward);
          setIsLoading(active.is_loading);
          window.grove.browser.switchTab(active.id).catch(() => {});
          return;
        }

        let loadedSettings: GroveSettings | null = null;
        try {
          loadedSettings = await window.grove.settings?.get?.();
        } catch {
          /* ignore */
        }

        const shouldRestore = !explicitUrl && loadedSettings?.browserRestoreSession !== false;
        let savedEssentials = [] as ReturnType<typeof parsePersistedTabs>;
        let savedSession = [] as ReturnType<typeof parsePersistedTabs>;
        try {
          savedEssentials = parsePersistedTabs(localStorage.getItem(ESSENTIALS_STORAGE_KEY));
          savedSession = parsePersistedTabs(localStorage.getItem(SESSION_TABS_STORAGE_KEY));
        } catch {
          /* ignore storage errors */
        }

        const restoredTabs = explicitUrl
          ? mergeRestoredTabs(savedEssentials, [], false)
          : mergeRestoredTabs(savedEssentials, savedSession, shouldRestore);

        if (restoredTabs.length > 0) {
          let activeRestoredTab: BrowserTabInfo | null = null;
          for (let i = 0; i < restoredTabs.length; i++) {
            if (cancelled) return;
            const item = restoredTabs[i];
            const pinOpts =
              item.essential || item.pinned
                ? { pinned: Boolean(item.pinned), essential: Boolean(item.essential) }
                : undefined;
            const tab = await window.grove.browser.createTab(item.url, pinOpts);
            if (i === 0) activeRestoredTab = tab;
          }

          // When launched with an explicit URL, or when session restore is off
          // (so only persistent Essentials were restored), open the target/new
          // tab and make it active.
          if (explicitUrl || !shouldRestore) {
            if (cancelled) return;
            const target = explicitUrl || newTabUrl(loadedSettings);
            const tab = await window.grove.browser.createTab(target);
            if (cancelled) return;
            pendingNavigationRef.current = { url: tab.url, at: Date.now() };
            setActiveTabId(tab.id);
            setCurrentUrl(tab.url);
            setDisplayTitle(
              internalPageTitle(tab.url, t) || tab.title || extractDomain(tab.url)
            );
            setIsLoading(!isInternalBrowserUrl(tab.url));
            recordVisit(tab.url, tab.title);
            refreshTabs();
            if (!explicitUrl) onNewTabCreated?.();
          } else if (activeRestoredTab) {
            pendingNavigationRef.current = { url: activeRestoredTab.url, at: Date.now() };
            setActiveTabId(activeRestoredTab.id);
            setCurrentUrl(activeRestoredTab.url);
            setDisplayTitle(activeRestoredTab.title || extractDomain(activeRestoredTab.url));
            setIsLoading(true);
            await window.grove.browser.switchTab(activeRestoredTab.id).catch(() => {});
            refreshTabs();
          }
        } else {
          const tab = await window.grove.browser.createTab(explicitUrl || newTabUrl(loadedSettings));
          if (cancelled) return;
          pendingNavigationRef.current = { url: tab.url, at: Date.now() };
          setActiveTabId(tab.id);
          setCurrentUrl(tab.url);
          setDisplayTitle(
            internalPageTitle(tab.url, t) || tab.title || extractDomain(tab.url)
          );
          setIsLoading(!isInternalBrowserUrl(tab.url));
          recordVisit(tab.url, tab.title);
          refreshTabs();
          // Fresh boot on the home hub: the address bar is the first thing the
          // user wants to type into.
          onNewTabCreated?.();
        }
      } catch (err) {
        console.error('[browser] failed to init tabs:', err);
      } finally {
        if (!cancelled) sessionHydratedRef.current = true;
      }
    };

    void initTabs();
    return () => {
      cancelled = true;
    };
  }, [
    explicitUrl,
    onNewTabCreated,
    pendingNavigationRef,
    recordVisit,
    refreshTabs,
    setActiveTabId,
    setCanGoBack,
    setCanGoForward,
    setCurrentUrl,
    setDisplayTitle,
    setIsLoading,
    setTabs,
  ]);

  // Persist Essentials unconditionally (Option 2b: Essentials survive closing)
  // and full session tabs when session restore is enabled.
  useEffect(() => {
    if (!sessionHydratedRef.current) return;

    const serializedEssentials = serializeEssentials(tabs);
    if (serializedEssentials !== lastPersistedEssentialsRef.current) {
      try {
        if (serializedEssentials !== null) {
          localStorage.setItem(ESSENTIALS_STORAGE_KEY, serializedEssentials);
        } else {
          localStorage.removeItem(ESSENTIALS_STORAGE_KEY);
        }
        lastPersistedEssentialsRef.current = serializedEssentials;
      } catch {
        /* ignore storage errors */
      }
    }

    if (!shouldPersistBrowserSession(sessionHydratedRef.current, settings?.browserRestoreSession))
      return;
    const serialized = serializeSessionTabs(tabs);
    if (serialized === lastPersistedSessionRef.current) return;
    try {
      if (serialized !== null) localStorage.setItem(SESSION_TABS_STORAGE_KEY, serialized);
      else localStorage.removeItem(SESSION_TABS_STORAGE_KEY);
      lastPersistedSessionRef.current = serialized;
    } catch {
      /* ignore storage errors */
    }
  }, [tabs, settings]);

  const handleNavigate = useCallback(
    (raw: string) => {
      if (activeTabId === null) return;
      setHistoryOpen(false);
      const url = normalizeUrl(
        raw,
        settings?.browserSearchEngine,
        settings?.browserCustomSearchUrl,
        settings?.browserHomepage
      );
      pendingNavigationRef.current = { url, at: Date.now() };
      currentUrlRef.current = url;
      setCurrentUrl(url);
      setInputValue(url);
      setIsLoading(true);
      recordVisit(url, extractDomain(url));
      window.grove.browser.navigate(activeTabId, url).catch((err) => {
        console.error('[browser] navigate failed:', err);
        pendingNavigationRef.current = null;
        setIsLoading(false);
      });
    },
    [
      activeTabId,
      currentUrlRef,
      pendingNavigationRef,
      recordVisit,
      setCurrentUrl,
      setHistoryOpen,
      setInputValue,
      setIsLoading,
      settings,
    ]
  );

  const handleBack = useCallback(() => {
    if (activeTabId === null) return;
    window.grove.browser.goBack(activeTabId).catch(() => {});
  }, [activeTabId]);

  const handleForward = useCallback(() => {
    if (activeTabId === null) return;
    window.grove.browser.goForward(activeTabId).catch(() => {});
  }, [activeTabId]);

  // Trackpad horizontal swipe navigation
  const lastSwipeTimeRef = useRef<number>(0);
  const swipeDeltaAccRef = useRef<number>(0);

  useEffect(() => {
    if (settings?.browserSwipeGestures === false) return;
    const handleWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest('aside') ||
          target.closest('.overflow-x-auto, .overflow-x-scroll') ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (Math.abs(e.deltaX) < 15 || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.2) {
        swipeDeltaAccRef.current = 0;
        return;
      }
      swipeDeltaAccRef.current += e.deltaX;
      const now = Date.now();
      if (now - lastSwipeTimeRef.current < 600) return;

      if (swipeDeltaAccRef.current < -50) {
        swipeDeltaAccRef.current = 0;
        lastSwipeTimeRef.current = now;
        if (canGoBack) {
          handleBack();
          showHud('← Précédent');
        }
      } else if (swipeDeltaAccRef.current > 50) {
        swipeDeltaAccRef.current = 0;
        lastSwipeTimeRef.current = now;
        if (canGoForward) {
          handleForward();
          showHud('Suivant →');
        }
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [canGoBack, canGoForward, handleBack, handleForward, settings?.browserSwipeGestures, showHud]);

  const handleReload = useCallback(() => {
    if (activeTabId === null) return;
    if (isLoading) {
      window.grove.browser.stop(activeTabId).catch(() => {});
      setIsLoading(false);
    } else {
      window.grove.browser.reload(activeTabId).catch(() => {});
      setIsLoading(true);
    }
  }, [activeTabId, isLoading, setIsLoading]);

  const handleReloadSkipCache = useCallback(() => {
    if (activeTabId === null) return;
    window.grove.browser?.reloadSkipCache?.(activeTabId).catch(() => {});
    showHud('Rechargement forcé (sans cache)');
  }, [activeTabId, showHud]);

  const handleStopLoading = useCallback(() => {
    if (activeTabId !== null && isLoading) {
      window.grove.browser?.stop?.(activeTabId).catch(() => {});
      setIsLoading(false);
      showHud('Chargement arrêté');
    }
  }, [activeTabId, isLoading, setIsLoading, showHud]);

  const handleGoHome = useCallback(() => {
    handleNavigate(settings?.browserHomepage || 'https://duckduckgo.com');
  }, [handleNavigate, settings]);

  const handleNewTab = useCallback(
    (targetUrl?: string, options?: { focusOmnibar?: boolean }) => {
      const url = targetUrl || newTabUrl(settings);
      pendingNavigationRef.current = { url, at: Date.now() };
      window.grove.browser
        .createTab(url)
        .then((newTab) => {
          pendingNavigationRef.current = { url: newTab.url, at: Date.now() };
          setActiveTabId(newTab.id);
          setCurrentUrl(newTab.url);
          setInputValue(newTab.url);
          setDisplayTitle(
            internalPageTitle(newTab.url, t) || newTab.title || extractDomain(newTab.url)
          );
          setIsLoading(!isInternalBrowserUrl(newTab.url));
          recordVisit(newTab.url, newTab.title);
          refreshTabs();
          // A blank new tab is user-initiated: put the cursor in the omnibar.
          // A URL-bearing tab (target=_blank, "open in new tab", duplicate) must
          // leave the user where they are.
          if (options?.focusOmnibar ?? !targetUrl) onNewTabCreated?.();
        })
        .catch((err) => {
          pendingNavigationRef.current = null;
          console.error('[browser] failed to create tab:', err);
        });
    },
    [
      onNewTabCreated,
      pendingNavigationRef,
      recordVisit,
      refreshTabs,
      setActiveTabId,
      setCurrentUrl,
      setDisplayTitle,
      setInputValue,
      setIsLoading,
      settings,
    ]
  );

  // target="_blank" / window.open() hand-off
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    listen<string>(NEW_TAB_URL_EVENT, (event) => {
      const url = event.payload;
      if (typeof url !== 'string' || !url) return;
      handleNewTab(url);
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
  }, [handleNewTab]);

  const handleSelectTab = useCallback(
    (tabId: number) => {
      if (tabId === activeTabId) return;
      const targetTab = tabs.find((t) => t.id === tabId);
      if (targetTab?.url) {
        currentUrlRef.current = targetTab.url;
      }
      window.grove.browser
        .switchTab(tabId)
        .then(() => {
          setActiveTabId(tabId);
          window.grove.browser.getTabState(tabId).then((tab) => {
            pendingNavigationRef.current = tab.is_loading
              ? { url: tab.url, at: Date.now() }
              : null;
            currentUrlRef.current = tab.url;
            setCurrentUrl(tab.url);
            setInputValue(tab.url);
            setDisplayTitle(
              internalPageTitle(tab.url, t) || tab.title || extractDomain(tab.url)
            );
            setCanGoBack(tab.can_go_back);
            setCanGoForward(tab.can_go_forward);
            setIsLoading(tab.is_loading);
          });
        })
        .catch((err) => console.error('[browser] failed to switch tab:', err));
    },
    [
      activeTabId,
      currentUrlRef,
      pendingNavigationRef,
      setActiveTabId,
      setCanGoBack,
      setCanGoForward,
      setCurrentUrl,
      setDisplayTitle,
      setInputValue,
      setIsLoading,
      tabs,
    ]
  );

  const handleOpenPreferences = useCallback(() => {
    const existing = tabs.find((t) => isPreferencesUrl(t.url));
    if (existing) handleSelectTab(existing.id);
    else handleNewTab('about:preferences');
  }, [tabs, handleSelectTab, handleNewTab]);

  const rememberClosedTab = useCallback((tab: BrowserTabInfo) => {
    if (!tab.url || isInternalBrowserUrl(tab.url) || tab.url === 'about:blank') return;
    recentlyClosedTabsRef.current.push({
      url: tab.url,
      title: tab.title || extractDomain(tab.url),
    });
    if (recentlyClosedTabsRef.current.length > 25) recentlyClosedTabsRef.current.shift();
  }, []);

  const handleCloseTab = useCallback(
    (tabId: number, options?: { force?: boolean }) => {
      const closing = tabs.find((t) => t.id === tabId);
      // Option 2b: Essential tabs survive ⌘W / accidental close. Only an
      // explicit forced removal (from the context menu) destroys them.
      if (closing?.essential && !options?.force) {
        if (tabId === activeTabId) {
          const ordered = partitionTabs(tabs).ordered;
          const fallback =
            ordered.find((t) => t.id !== tabId && !t.essential) ??
            ordered.find((t) => t.id !== tabId);
          if (fallback) handleSelectTab(fallback.id);
        }
        showHud('Onglet essentiel conservé');
        return;
      }

      if (closing) rememberClosedTab(closing);
      if (tabId === activeTabId) pendingNavigationRef.current = null;

      window.grove.browser
        .closeTab(tabId)
        .then((nextActiveId) => {
          if (nextActiveId !== null && nextActiveId !== undefined) handleSelectTab(nextActiveId);
          else handleNewTab();
          refreshTabs();
        })
        .catch((err) => console.error('[browser] failed to close tab:', err));
    },
    [
      activeTabId,
      handleNewTab,
      handleSelectTab,
      pendingNavigationRef,
      rememberClosedTab,
      refreshTabs,
      showHud,
      tabs,
    ]
  );

  const handleCloseTabs = useCallback(
    (tabId: number, mode: 'others' | 'right') => {
      const ordered = partitionTabs(tabs).ordered;
      const index = ordered.findIndex((tab) => tab.id === tabId);
      if (index === -1) return;
      const candidates =
        mode === 'others'
          ? ordered.filter((tab) => tab.id !== tabId)
          : ordered.slice(index + 1);
      // Bulk close never wipes Essentials or Pinned tabs.
      const closing = candidates.filter((tab) => !isProtectedTab(tab));
      if (closing.length === 0) return;

      closing.forEach(rememberClosedTab);
      if (closing.some((tab) => tab.id === activeTabId)) pendingNavigationRef.current = null;

      Promise.all(closing.map((tab) => window.grove.browser.closeTab(tab.id).catch(() => null)))
        .then(() => window.grove.browser.switchTab(tabId).catch(() => {}))
        .then(() => {
          handleSelectTab(tabId);
          refreshTabs();
        })
        .catch(() => refreshTabs());
    },
    [activeTabId, handleSelectTab, pendingNavigationRef, rememberClosedTab, refreshTabs, tabs]
  );

  const handleSetTabPin = useCallback(
    (
      tabId: number,
      pinned: boolean,
      essential: boolean,
      order?: number[],
      hudMessage?: string
    ) => {
      const normPinned = essential ? false : pinned;
      setTabs((prev) => {
        const updated = prev.map((t) =>
          t.id === tabId ? { ...t, pinned: normPinned, essential } : t
        );
        if (order && order.length > 0) {
          const byId = new Map(updated.map((t) => [t.id, t]));
          const ordered = order
            .map((id) => byId.get(id))
            .filter((t): t is BrowserTabInfo => t !== undefined);
          if (ordered.length === updated.length) return partitionTabs(ordered).ordered;
        }
        return partitionTabs(updated).ordered;
      });
      if (hudMessage) showHud(hudMessage);

      window.grove.browser
        ?.setTabPin?.(tabId, normPinned, essential, order)
        .then(() => refreshTabs())
        .catch(() => refreshTabs());
    },
    [refreshTabs, setTabs, showHud]
  );

  const handleTogglePinActiveTab = useCallback(() => {
    if (activeTabId === null) return;
    const active = tabs.find((t) => t.id === activeTabId);
    if (!active) return;
    if (active.essential || active.pinned) {
      handleSetTabPin(active.id, false, false, undefined, 'Onglet désépinglé');
    } else {
      handleSetTabPin(active.id, true, false, undefined, 'Onglet épinglé');
    }
  }, [activeTabId, handleSetTabPin, tabs]);

  const handleReopenClosedTab = useCallback(() => {
    const last = recentlyClosedTabsRef.current.pop();
    if (last?.url) handleNewTab(last.url);
  }, [handleNewTab]);

  const handleReorderTabs = useCallback(
    (order: number[]) => {
      const byId = new Map(tabs.map((t) => [t.id, t]));
      const optimistic = order
        .map((id) => byId.get(id))
        .filter((t): t is BrowserTabInfo => t !== undefined);
      if (optimistic.length === tabs.length) setTabs(optimistic);

      window.grove.browser
        ?.reorderTabs?.(order)
        .then((applied) => {
          if (!Array.isArray(applied)) return;
          const map = new Map(tabs.map((t) => [t.id, t]));
          const synced = applied
            .map((id) => map.get(id))
            .filter((t): t is BrowserTabInfo => t !== undefined);
          if (synced.length === applied.length) setTabs(synced);
        })
        .catch(() => refreshTabs());
    },
    [tabs, refreshTabs, setTabs]
  );

  const handleDuplicateTab = useCallback(() => {
    if (currentUrl) {
      handleNewTab(currentUrl);
      showHud('Onglet dupliqué');
    }
  }, [currentUrl, handleNewTab, showHud]);

  const handleNextTab = useCallback(() => {
    const ordered = partitionTabs(tabs).ordered;
    if (ordered.length <= 1 || activeTabId === null) return;
    const curIdx = ordered.findIndex((t) => t.id === activeTabId);
    if (curIdx === -1) return;
    handleSelectTab(ordered[(curIdx + 1) % ordered.length].id);
  }, [tabs, activeTabId, handleSelectTab]);

  const handlePrevTab = useCallback(() => {
    const ordered = partitionTabs(tabs).ordered;
    if (ordered.length <= 1 || activeTabId === null) return;
    const curIdx = ordered.findIndex((t) => t.id === activeTabId);
    if (curIdx === -1) return;
    handleSelectTab(ordered[(curIdx - 1 + ordered.length) % ordered.length].id);
  }, [tabs, activeTabId, handleSelectTab]);

  const handleSelectTabByIndex = useCallback(
    (index: number) => {
      const ordered = partitionTabs(tabs).ordered;
      if (index >= 0 && index < ordered.length) handleSelectTab(ordered[index].id);
    },
    [tabs, handleSelectTab]
  );

  const handleSelectLastTab = useCallback(() => {
    const ordered = partitionTabs(tabs).ordered;
    if (ordered.length > 0) handleSelectTab(ordered[ordered.length - 1].id);
  }, [tabs, handleSelectTab]);

  const handleCloseWindow = useCallback(() => {
    if (window.grove?.window?.close) {
      window.grove.window.close();
    } else {
      try {
        getCurrentWindow().close();
      } catch {
        window.close();
      }
    }
  }, []);

  return {
    refreshTabs,
    handleNavigate,
    handleBack,
    handleForward,
    handleReload,
    handleReloadSkipCache,
    handleStopLoading,
    handleGoHome,
    handleNewTab,
    handleSelectTab,
    handleOpenPreferences,
    handleCloseTab,
    handleCloseTabs,
    handleSetTabPin,
    handleTogglePinActiveTab,
    handleReopenClosedTab,
    handleReorderTabs,
    handleDuplicateTab,
    handleNextTab,
    handlePrevTab,
    handleSelectTabByIndex,
    handleSelectLastTab,
    handleCloseWindow,
  };
}
