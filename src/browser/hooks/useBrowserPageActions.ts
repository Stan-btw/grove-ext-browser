import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { GroveSettings } from '../../types';
import { useI18n } from '@grove/ui';
import { copyText, readClipboardText } from '../../ui/clipboard';
import type { BrowserBookmark } from '../components/TabBar';
import {
  buildSearchUrl,
  extractDomain,
  mergeSuggestions,
  type OmnibarSuggestion,
  type SearchEngineId,
} from '../browserUtils';

const PAGE_CUT_SCRIPT = `(function () {
  var el = document.activeElement;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
    var start = el.selectionStart;
    var end = el.selectionEnd;
    if (typeof start === 'number' && typeof end === 'number' && end > start) {
      try {
        el.setRangeText('', start, end, 'end');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      } catch (e) {}
    }
  }
  try { if (document.execCommand('delete')) return true; } catch (e) {}
  try { var selection = window.getSelection(); if (selection) selection.deleteFromDocument(); } catch (e) {}
  return true;
})()`;

function buildPagePasteScript(text: string): string {
  return `(function () {
  var text = ${JSON.stringify(text)};
  try { if (document.execCommand('insertText', false, text)) return true; } catch (e) {}
  var el = document.activeElement;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
    var start = el.selectionStart || 0;
    var end = el.selectionEnd || 0;
    var value = el.value || '';
    var descriptor = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value');
    var next = value.slice(0, start) + text + value.slice(end);
    if (descriptor && descriptor.set) descriptor.set.call(el, next);
    else el.value = next;
    try { el.setSelectionRange(start + text.length, start + text.length); } catch (e) {}
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  if (el && el.isContentEditable) {
    try { return document.execCommand('insertText', false, text); } catch (e) {}
  }
  return false;
})()`;
}

export interface UseBrowserPageActionsDeps {
  activeTabId: number | null;
  currentUrl: string;
  displayTitle: string;
  inputFocused: boolean;
  inputValue: string;
  inputRef: RefObject<HTMLInputElement | null>;
  settings: GroveSettings | null;
  handleNavigate: (raw: string) => void;
  handleNewTab: (url?: string) => void;
  showHud: (msg: string) => void;
}

export function useBrowserPageActions(deps: UseBrowserPageActionsDeps) {
  const { t } = useI18n() as unknown as {
    t: (key: string, params?: Record<string, unknown>) => string;
  };
  const {
    activeTabId,
    currentUrl,
    displayTitle,
    inputFocused,
    inputValue,
    inputRef,
    settings,
    handleNavigate,
    handleNewTab,
    showHud,
  } = deps;

  const [bookmarks, setBookmarks] = useState<BrowserBookmark[]>([]);
  const [suggestions, setSuggestions] = useState<OmnibarSuggestion[]>([]);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [findInPageOpen, setFindInPageOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const findInputRef = useRef<HTMLInputElement>(null);
  const [, setZoomLevel] = useState(100);

  const refreshBookmarks = useCallback(() => {
    window.grove.browser
      ?.getBookmarks?.()
      .then((list) => setBookmarks(list || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshBookmarks();
  }, [refreshBookmarks]);

  const isCurrentBookmarked = bookmarks.some((b) => b.url === currentUrl);

  const toggleBookmarkFor = useCallback(
    async (url: string, title: string) => {
      if (!url) return;
      try {
        if (bookmarks.some((bookmark) => bookmark.url === url)) {
          await window.grove.browser?.removeBookmark?.(url);
          showHud(t('browser.hud.removedFromBookmarks'));
        } else {
          await window.grove.browser?.addBookmark?.(url, title || extractDomain(url));
          showHud(t('browser.hud.addedToBookmarks'));
        }
        refreshBookmarks();
      } catch (err) {
        console.error('[browser] failed to toggle bookmark:', err);
      }
    },
    [bookmarks, refreshBookmarks, showHud]
  );

  const handleToggleBookmark = useCallback(() => {
    void toggleBookmarkFor(currentUrl, displayTitle || extractDomain(currentUrl));
  }, [currentUrl, displayTitle, toggleBookmarkFor]);

  // Omnibar suggestions (debounced)
  useEffect(() => {
    if (!inputFocused) {
      setSuggestions((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const query = inputValue.trim();
    let cancelled = false;
    const timer = setTimeout(() => {
      const request = query
        ? window.grove.browser?.searchHistory?.(query, 8)
        : window.grove.browser?.getHistory?.(8);
      Promise.resolve(request)
        .then((rows) => {
          if (!cancelled) setSuggestions(mergeSuggestions(rows ?? [], bookmarks, 8));
        })
        .catch(() => {
          if (!cancelled) setSuggestions([]);
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [inputFocused, inputValue, bookmarks]);

  useEffect(() => {
    setActiveSuggestion(-1);
  }, [suggestions]);

  const handleSelectSuggestion = useCallback(
    (suggestion: OmnibarSuggestion) => {
      setSuggestions([]);
      handleNavigate(suggestion.url);
      inputRef.current?.blur();
    },
    [handleNavigate, inputRef]
  );

  const executeFind = useCallback(
    (forward: boolean = true) => {
      if (!findQuery.trim()) return;
      const script = `window.find(${JSON.stringify(findQuery)}, false, ${!forward}, true, false, true, false);`;
      window.grove.browser?.evalActive?.(script).catch(() => {});
    },
    [findQuery]
  );

  const handleFindInPage = useCallback(() => {
    setFindInPageOpen(true);
    setTimeout(() => {
      findInputRef.current?.focus();
      findInputRef.current?.select();
    }, 50);
  }, []);

  const handleCloseFind = useCallback(() => {
    setFindInPageOpen(false);
    setFindQuery('');
    window.grove.browser?.evalActive?.('window.getSelection()?.removeAllRanges();').catch(() => {});
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoomLevel((prev) => {
      const next = Math.min(prev + 10, 300);
      window.grove.browser?.evalActive?.(`document.body.style.zoom = '${next / 100}';`).catch(() => {});
      showHud(t('browser.hud.zoomLevel', { level: next }));
      return next;
    });
  }, [showHud]);

  const handleZoomOut = useCallback(() => {
    setZoomLevel((prev) => {
      const next = Math.max(prev - 10, 40);
      window.grove.browser?.evalActive?.(`document.body.style.zoom = '${next / 100}';`).catch(() => {});
      showHud(t('browser.hud.zoomLevel', { level: next }));
      return next;
    });
  }, [showHud]);

  const handleResetZoom = useCallback(() => {
    setZoomLevel(100);
    window.grove.browser?.evalActive?.("document.body.style.zoom = '1';").catch(() => {});
    showHud(t('browser.hud.zoomReset'));
  }, [showHud]);

  const handleCopyUrl = useCallback(() => {
    if (!currentUrl) return;
    navigator.clipboard.writeText(currentUrl).catch(() => {});
  }, [currentUrl]);

  const handleCopyUrlWithHud = useCallback(() => {
    if (!currentUrl) return;
    handleCopyUrl();
    showHud(t('browser.hud.urlCopiedClipboard'));
  }, [currentUrl, handleCopyUrl, showHud]);

  const handleCopyUrlMarkdown = useCallback(() => {
    if (!currentUrl) return;
    const title = displayTitle || extractDomain(currentUrl);
    navigator.clipboard
      .writeText(`[${title}](${currentUrl})`)
      .then(() => showHud(t('browser.hud.markdownLinkCopied')))
      .catch(() => {});
  }, [currentUrl, displayTitle, showHud]);

  const handleOpenExternal = useCallback(() => {
    if (!currentUrl) return;
    if (window.grove?.openUrl) window.grove.openUrl(currentUrl).catch(() => {});
    else window.open(currentUrl, '_blank');
  }, [currentUrl]);

  const handlePrintPage = useCallback(() => {
    window.grove.browser?.evalActive?.('window.print();').catch(() => {});
  }, []);

  const handleToggleDevtools = useCallback(() => {
    if (activeTabId === null) return;
    window.grove.browser?.toggleDevtools?.(activeTabId).catch(() => {});
  }, [activeTabId]);

  const handleInspectElement = useCallback(() => {
    if (activeTabId === null) return;
    window.grove.browser?.inspectElement?.(activeTabId).catch(() => {});
  }, [activeTabId]);

  const handleCopyText = useCallback(
    (text: string, message?: string) => {
      if (!text) return;
      void copyText(text);
      if (message) showHud(message);
    },
    [showHud]
  );

  const handleSearchSelection = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      const engine = (settings?.browserSearchEngine as SearchEngineId) || 'duckduckgo';
      handleNewTab(buildSearchUrl(text, engine, settings?.browserCustomSearchUrl));
    },
    [handleNewTab, settings]
  );

  const cutPageSelection = useCallback(
    (selectedText?: string) => {
      if (selectedText) void copyText(selectedText);
      window.grove.browser?.evalActive?.(PAGE_CUT_SCRIPT).catch(() => {});
      showHud(t('browser.hud.selectionCut'));
    },
    [showHud]
  );

  const handlePasteIntoPage = useCallback(async () => {
    const text = await readClipboardText();
    if (!text) {
      showHud(t('browser.hud.clipboardEmpty'));
      return;
    }
    window.grove.browser?.evalActive?.(buildPagePasteScript(text))?.catch(() => {});
  }, [showHud]);

  return {
    bookmarks,
    refreshBookmarks,
    isCurrentBookmarked,
    toggleBookmarkFor,
    handleToggleBookmark,
    suggestions,
    setSuggestions,
    activeSuggestion,
    setActiveSuggestion,
    handleSelectSuggestion,
    findInPageOpen,
    findQuery,
    setFindQuery,
    findInputRef,
    executeFind,
    handleFindInPage,
    handleCloseFind,
    handleZoomIn,
    handleZoomOut,
    handleResetZoom,
    handleCopyUrlWithHud,
    handleCopyUrlMarkdown,
    handleOpenExternal,
    handlePrintPage,
    handleToggleDevtools,
    handleInspectElement,
    handleCopyText,
    handleSearchSelection,
    cutPageSelection,
    handlePasteIntoPage,
  };
}
