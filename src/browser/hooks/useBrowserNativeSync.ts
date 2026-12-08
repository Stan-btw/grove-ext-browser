import { useCallback, useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { useI18n } from '@grove/ui';
import { listen } from '@tauri-apps/api/event';
import type { GroveSettings } from '../../types';
import {
  BROWSER_STATE_CHANGED_EVENT,
  EXTERNAL_URL_EVENT,
  type BrowserSnapshot,
  type BrowserTabInfo,
} from '../../ui/browserBridge';
import {
  COMPACT_SIDEBAR_RESIZE_OVERLAY_WIDTH,
  compactSidebarOverlayWidth,
  extractDomain,
  internalPageTitle,
  isInternalBrowserUrl,
  parseNavProbe,
  resolveLiveNavigation,
  type PendingNavigation,
} from '../browserUtils';
import { computeSplitPaneRects, type SplitViewState } from '../splitLayout';

const SPA_URL_PROBE_MS = 1500;

export interface UseBrowserNativeSyncDeps {
  tabsRef: RefObject<BrowserTabInfo[]>;
  activeTabId: number | null;
  activeTabIdRef: RefObject<number | null>;
  currentUrl: string;
  currentUrlRef: RefObject<string>;
  inputFocusedRef: RefObject<boolean>;
  pendingNavigationRef: RefObject<PendingNavigation | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  isLoading: boolean;
  sidebarOpen: boolean;
  effectiveCompact: boolean;
  isExpandedInCompact: boolean;
  compactSidebarWidth: number | null;
  isResizingCompact: boolean;
  showContentOverlay: boolean;
  viewportWidth: number;
  overlayMode: boolean;
  splitView?: SplitViewState | null;
  setSettings: Dispatch<SetStateAction<GroveSettings | null>>;
  setSidebarOpen: Dispatch<SetStateAction<boolean>>;
  setTabs: Dispatch<SetStateAction<BrowserTabInfo[]>>;
  setActiveTabId: Dispatch<SetStateAction<number | null>>;
  setCurrentUrl: Dispatch<SetStateAction<string>>;
  setInputValue: Dispatch<SetStateAction<string>>;
  setDisplayTitle: Dispatch<SetStateAction<string>>;
  setCanGoBack: Dispatch<SetStateAction<boolean>>;
  setCanGoForward: Dispatch<SetStateAction<boolean>>;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  recordVisit: (url: string, title?: string) => void;
  showHud: (msg: string) => void;
}

export function useBrowserNativeSync(deps: UseBrowserNativeSyncDeps) {
  const { t } = useI18n();
  const {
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
    effectiveCompact,
    isExpandedInCompact,
    compactSidebarWidth,
    isResizingCompact,
    showContentOverlay,
    viewportWidth,
    overlayMode,
    splitView = null,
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
  } = deps;

  const [progress, setProgress] = useState(0);
  const [showProgress, setShowProgress] = useState(false);
  const [isForceDark, setIsForceDark] = useState(false);
  const [defaultForceDarkPending, setDefaultForceDarkPending] = useState(false);
  const [adblockEnabled, setAdblockEnabled] = useState(true);
  const [shieldMenuOpen, setShieldMenuOpen] = useState(false);

  const lastNativeBoundsRef = useRef<string | null>(null);
  const lastNativeCompactKeyRef = useRef<string | null>(null);

  // Sync settings and theme changes with backend native webviews
  useEffect(() => {
    const handleSettingsChange = (s: GroveSettings) => {
      setSettings(s);
      window.grove.browser?.setTheme?.(s.theme).catch(() => {});
      if (s.browserBlockAds !== undefined) setAdblockEnabled(s.browserBlockAds);
    };
    window.grove.browser
      ?.getAdblockState?.()
      .then((st) => {
        if (st && typeof st.enabled === 'boolean') setAdblockEnabled(st.enabled);
      })
      .catch(() => {});
    window.grove.settings
      ?.get?.()
      .then((s) => {
        handleSettingsChange(s);
        if (s.browserSidebarOpen !== undefined) setSidebarOpen(s.browserSidebarOpen);
        if (s.browserDefaultForceDark) setDefaultForceDarkPending(true);
      })
      .catch(() => {});
    window.grove.settings?.onChanged?.(handleSettingsChange);
    return () => {
      window.grove.settings?.offChanged?.(handleSettingsChange);
    };
  }, [setSettings, setSidebarOpen]);

  // Loading progress bar animation
  useEffect(() => {
    if (isLoading) {
      setShowProgress(true);
      setProgress((prev) => (prev > 0 && prev < 85 ? prev : 20));
      const interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) return prev;
          const increment = Math.max((90 - prev) * 0.15, 1.5);
          return Math.min(prev + increment, 90);
        });
      }, 150);
      return () => clearInterval(interval);
    }
    setProgress(100);
    const hideTimer = setTimeout(() => {
      setShowProgress(false);
      setProgress(0);
    }, 350);
    return () => clearTimeout(hideTimer);
  }, [isLoading]);

  // External scheme URL hand-off (mailto:, tel:, ...)
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    listen<string>(EXTERNAL_URL_EVENT, (event) => {
      const url = event.payload;
      if (typeof url !== 'string' || !url) return;
      window.grove.openUrl(url).catch(() => {});
      showHud(`Ouverture externe : ${url.slice(0, 60)}`);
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
  }, [showHud]);

  // Native tab state snapshot listener
  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    listen<BrowserSnapshot>(BROWSER_STATE_CHANGED_EVENT, ({ payload }) => {
      setTabs((previous) =>
        JSON.stringify(previous) === JSON.stringify(payload.tabs) ? previous : payload.tabs
      );

      const active = payload.tabs.find((tab) => tab.id === payload.active_tab_id);
      if (!active) {
        activeTabIdRef.current = null;
        setActiveTabId(null);
        setCanGoBack(false);
        setCanGoForward(false);
        setIsLoading(false);
        return;
      }

      const wasSameActiveTab = activeTabIdRef.current === active.id;
      activeTabIdRef.current = active.id;
      setActiveTabId(active.id);
      setCanGoBack(active.can_go_back);
      setCanGoForward(active.can_go_forward);
      setIsLoading(active.is_loading);
      if (active.url && active.url !== currentUrlRef.current) {
        currentUrlRef.current = active.url;
        setCurrentUrl(active.url);
        if (!inputFocusedRef.current) setInputValue(active.url);
        // Only record a history visit when the same active tab navigated to a
        // new URL — never on a tab switch (`wasSameActiveTab === false`).
        if (wasSameActiveTab) recordVisit(active.url, active.title);
      }
      if (active.title) {
        setDisplayTitle(
          internalPageTitle(active.url, t) || active.title || extractDomain(active.url)
        );
      }
    })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch((err) => console.error('[browser] failed to subscribe to tab updates:', err));

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [
    activeTabIdRef,
    currentUrlRef,
    inputFocusedRef,
    recordVisit,
    setActiveTabId,
    setCanGoBack,
    setCanGoForward,
    setCurrentUrl,
    setDisplayTitle,
    setInputValue,
    setIsLoading,
    setTabs,
  ]);

  // Keep native webview bounds & compact overlay in sync
  useEffect(() => {
    if (activeTabId === null) return;

    const updateBounds = () => {
      if (effectiveCompact) {
        const sidebarWidth = isResizingCompact
          ? COMPACT_SIDEBAR_RESIZE_OVERLAY_WIDTH
          : isExpandedInCompact
            ? compactSidebarOverlayWidth(viewportWidth, compactSidebarWidth)
            : 16;
        const compactKey = `compact:${activeTabId}:${sidebarWidth}:${window.innerHeight}`;
        if (lastNativeCompactKeyRef.current !== compactKey) {
          lastNativeCompactKeyRef.current = compactKey;
          lastNativeBoundsRef.current = null;
          window.grove.browser
            ?.setCompactOverlay?.(true, sidebarWidth)
            ?.then(() => {
              if (overlayMode) {
                return window.grove.browser?.setOverlayMode?.(true);
              }
            })
            .catch(() => {});
        }
        return;
      }

      if (overlayMode) return;

      const standardKey = `standard:${activeTabId}`;
      if (lastNativeCompactKeyRef.current !== standardKey) {
        lastNativeCompactKeyRef.current = standardKey;
        window.grove.browser?.setCompactOverlay?.(false, 0)?.catch(() => {});
      }

      if (showContentOverlay) {
        const hiddenBoundsKey = `${activeTabId}:0:0:0:0`;
        if (lastNativeBoundsRef.current !== hiddenBoundsKey) {
          lastNativeBoundsRef.current = hiddenBoundsKey;
          if (window.grove.browser?.applyTabLayout) {
            window.grove.browser
              .applyTabLayout({ panes: [], active_pane: 0 })
              .catch(() => {});
          } else {
            window.grove.browser?.setTabBounds?.(0, 0, 0, 0)?.catch(() => {});
          }
        }
        return;
      }

      const el = contentRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();

      if (splitView) {
        const layout = computeSplitPaneRects(rect, splitView);
        const splitKey =
          `split:${splitView.leftTabId}:${splitView.rightTabId}:${splitView.activePane}:${splitView.ratio}:` +
          [rect.x, rect.y, rect.width, rect.height]
            .map((value) => Math.round(value * 10) / 10)
            .join(':');
        if (lastNativeBoundsRef.current !== splitKey) {
          lastNativeBoundsRef.current = splitKey;
          window.grove.browser?.applyTabLayout?.(layout)?.catch(() => {});
        }
        return;
      }

      const bounds =
        `${activeTabId}:` +
        [rect.x, rect.y, rect.width, rect.height]
          .map((value) => Math.round(value * 10) / 10)
          .join(':');
      if (lastNativeBoundsRef.current !== bounds) {
        lastNativeBoundsRef.current = bounds;
        if (window.grove.browser?.applyTabLayout) {
          window.grove.browser
            .applyTabLayout({
              panes: [
                {
                  tab_id: activeTabId,
                  rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
                },
              ],
              active_pane: 0,
            })
            .catch(() => {});
        } else {
          window.grove.browser
            ?.setTabBounds?.(rect.x, rect.y, rect.width, rect.height)
            ?.catch(() => {});
        }
      }
    };

    updateBounds();
    const el = contentRef.current;
    let observer: ResizeObserver | undefined;
    let animationFrame = 0;
    const scheduleBoundsUpdate = () => {
      if (animationFrame) return;
      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0;
        updateBounds();
      });
    };
    if (el) {
      observer = new ResizeObserver(scheduleBoundsUpdate);
      observer.observe(el);
    }
    window.addEventListener('resize', scheduleBoundsUpdate);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', scheduleBoundsUpdate);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, [
    activeTabId,
    sidebarOpen,
    currentUrl,
    effectiveCompact,
    isExpandedInCompact,
    compactSidebarWidth,
    isResizingCompact,
    showContentOverlay,
    viewportWidth,
    overlayMode,
    splitView,
    contentRef,
  ]);

  // SPA pushState/popstate URL probe
  useEffect(() => {
    if (activeTabId === null) return;
    let cancelled = false;
    let inFlight = false;

    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const tab = tabsRef.current.find((item) => item.id === activeTabId);
        if (isInternalBrowserUrl(currentUrlRef.current) || isInternalBrowserUrl(tab?.url || '')) return;

        const probeRaw = await window.grove.browser
          .evalActive(`({ url: window.location.href, title: document.title })`)
          .catch(() => null);
        if (cancelled) return;

        const probe = parseNavProbe(probeRaw);
        const live = resolveLiveNavigation({
          probeUrl: probe?.url,
          tabUrl: tab?.url,
          tabLoading: tab?.is_loading ?? false,
          pending: pendingNavigationRef.current,
        });
        if (live.clearPending) pendingNavigationRef.current = null;
        const liveUrl = live.url;
        const liveTitle =
          tab?.is_loading && tab.title ? tab.title : probe?.title || tab?.title || '';

        if (liveUrl && liveUrl !== currentUrlRef.current) {
          currentUrlRef.current = liveUrl;
          setCurrentUrl(liveUrl);
          if (!inputFocusedRef.current) setInputValue(liveUrl);
          recordVisit(liveUrl, liveTitle);
        }
        if (liveTitle) setDisplayTitle(liveTitle);

        if (probe?.url && tab && probe.url !== tab.url && !tab.is_loading) {
          window.grove.browser.syncTabUrl?.(activeTabId, probe.url, probe.title).catch(() => {});
        }
      } finally {
        inFlight = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), SPA_URL_PROBE_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    activeTabId,
    currentUrlRef,
    inputFocusedRef,
    pendingNavigationRef,
    recordVisit,
    setCurrentUrl,
    setDisplayTitle,
    setInputValue,
    tabsRef,
  ]);

  // Per-tab force dark sync
  useEffect(() => {
    if (activeTabId === null) {
      setIsForceDark(false);
      return;
    }
    let cancelled = false;
    const sync = async () => {
      let enabled = false;
      try {
        enabled = Boolean(await window.grove.browser?.getForceDark?.(activeTabId));
        if (!cancelled && defaultForceDarkPending) {
          setDefaultForceDarkPending(false);
          if (!enabled) {
            enabled = Boolean(await window.grove.browser?.toggleForceDark?.());
          }
        }
      } catch (err) {
        console.error('[browser] failed to sync force dark:', err);
      }
      if (!cancelled) setIsForceDark(enabled);
    };
    void sync();
    return () => {
      cancelled = true;
    };
  }, [activeTabId, defaultForceDarkPending]);

  const handleToggleForceDark = useCallback(async () => {
    try {
      const enabled = await window.grove.browser?.toggleForceDark?.();
      if (typeof enabled === 'boolean') setIsForceDark(enabled);
    } catch (err) {
      console.error('[browser] failed to toggle force dark:', err);
    }
  }, []);

  const handleToggleAdblock = useCallback(async () => {
    try {
      const next = await window.grove.browser?.toggleAdblock?.();
      if (typeof next === 'boolean') setAdblockEnabled(next);
    } catch (err) {
      console.error('[browser] failed to toggle adblock:', err);
    }
  }, []);

  useEffect(() => {
    if (!shieldMenuOpen) return;
    const close = () => setShieldMenuOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shieldMenuOpen]);

  useEffect(() => {
    window.grove.browser?.setOverlayMode?.(overlayMode)?.catch(() => {});
  }, [overlayMode]);

  return {
    progress,
    showProgress,
    isForceDark,
    adblockEnabled,
    shieldMenuOpen,
    setShieldMenuOpen,
    handleToggleForceDark,
    handleToggleAdblock,
  };
}
