import { useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';
import { BROWSER_SHORTCUT_EVENT } from '../ui/browserBridge';
import {
  BROWSER_SHORTCUTS,
  matchesShortcut,
  isTypingInInput,
} from './browserShortcuts';

export interface BrowserShortcutHandlers {
  onNewTab: () => void;
  onCloseTab: () => void;
  onRestoreClosedTab: () => void;
  onDuplicateTab: () => void;
  onTogglePinTab?: () => void;
  onNextTab: () => void;
  onPrevTab: () => void;
  onSelectTabByIndex: (index: number) => void;
  onSelectLastTab: () => void;
  onCloseWindow: () => void;
  onBack: () => void;
  onForward: () => void;
  onReload: (skipCache?: boolean) => void;
  onStop: () => void;
  onGoHome: () => void;
  onGoHistory: () => void;
  onFocusSearch: () => void;
  onToggleQuickSearch?: () => void;
  onFindInPage: () => void;
  onFindNext: () => void;
  onFindPrev: () => void;
  onToggleCompactMode?: () => void;
  onToggleSidebar: () => void;
  onToggleFullScreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleForceDark: () => void;
  onCopyUrl: () => void;
  onCopyUrlMarkdown: () => void;
  onPrintPage: () => void;
  onBookmarkPage: () => void;
  onToggleDevtools?: () => void;
  onOpenPreferences: () => void;
  onToggleShortcutsHelp: () => void;
}

export function dispatchBrowserShortcut(
  shortcutId: string,
  h: BrowserShortcutHandlers
): boolean {
  switch (shortcutId) {
    case 'new_tab':
      h.onNewTab();
      return true;
    case 'close_tab':
      h.onCloseTab();
      return true;
    case 'restore_tab':
      h.onRestoreClosedTab();
      return true;
    case 'duplicate_tab':
      h.onDuplicateTab();
      return true;
    case 'pin_tab':
      h.onTogglePinTab?.();
      return true;
    case 'next_tab':
      h.onNextTab();
      return true;
    case 'prev_tab':
      h.onPrevTab();
      return true;
    case 'select_tab_1':
      h.onSelectTabByIndex(0);
      return true;
    case 'select_tab_2':
      h.onSelectTabByIndex(1);
      return true;
    case 'select_tab_3':
      h.onSelectTabByIndex(2);
      return true;
    case 'select_tab_4':
      h.onSelectTabByIndex(3);
      return true;
    case 'select_tab_5':
      h.onSelectTabByIndex(4);
      return true;
    case 'select_tab_6':
      h.onSelectTabByIndex(5);
      return true;
    case 'select_tab_7':
      h.onSelectTabByIndex(6);
      return true;
    case 'select_tab_8':
      h.onSelectTabByIndex(7);
      return true;
    case 'select_last_tab':
      h.onSelectLastTab();
      return true;
    case 'close_window':
      h.onCloseWindow();
      return true;
    case 'go_back':
      h.onBack();
      return true;
    case 'go_forward':
      h.onForward();
      return true;
    case 'reload':
      h.onReload(false);
      return true;
    case 'reload_skip_cache':
      h.onReload(true);
      return true;
    case 'stop_loading':
      h.onStop();
      return true;
    case 'go_home':
      h.onGoHome();
      return true;
    case 'go_history':
      h.onGoHistory();
      return true;
    case 'quick_search':
      h.onToggleQuickSearch?.();
      return true;
    case 'focus_search':
      h.onFocusSearch();
      return true;
    case 'find_in_page':
      h.onFindInPage();
      return true;
    case 'find_next':
      h.onFindNext();
      return true;
    case 'find_prev':
      h.onFindPrev();
      return true;
    case 'toggle_compact_mode':
      h.onToggleCompactMode?.();
      return true;
    case 'toggle_sidebar':
      h.onToggleSidebar();
      return true;
    case 'toggle_fullscreen':
      h.onToggleFullScreen();
      return true;
    case 'zoom_in':
      h.onZoomIn();
      return true;
    case 'zoom_out':
      h.onZoomOut();
      return true;
    case 'reset_zoom':
      h.onResetZoom();
      return true;
    case 'toggle_force_dark':
      h.onToggleForceDark();
      return true;
    case 'copy_url':
      h.onCopyUrl();
      return true;
    case 'copy_url_markdown':
      h.onCopyUrlMarkdown();
      return true;
    case 'print_page':
      h.onPrintPage();
      return true;
    case 'bookmark_page':
      h.onBookmarkPage();
      return true;
    case 'toggle_devtools':
      h.onToggleDevtools?.();
      return true;
    case 'open_preferences':
      h.onOpenPreferences();
      return true;
    case 'shortcuts_help':
      h.onToggleShortcutsHelp();
      return true;
    default:
      return false;
  }
}

export function useBrowserShortcuts(
  handlers: BrowserShortcutHandlers,
  enabled: boolean = true
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const isInput = isTypingInInput(e.target);
      const h = handlersRef.current;

      for (const sc of BROWSER_SHORTCUTS) {
        if (matchesShortcut(e, sc)) {
          // If user is actively typing in an input field, only allow shortcuts with modifiers (Cmd/Ctrl)
          // or explicitly allowed in input fields (like Esc or search focus)
          const hasCommandModifier = e.metaKey || e.ctrlKey;
          if (isInput && !sc.allowInInput && !hasCommandModifier) {
            continue;
          }

          e.preventDefault();
          dispatchBrowserShortcut(sc.id, h);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    // Also receive native Tauri menu accelerators so shortcuts still work when
    // a child WKWebView tab owns keyboard focus.
    let disposed = false;
    let unlisten: (() => void) | undefined;
    listen<string>(BROWSER_SHORTCUT_EVENT, ({ payload }) => {
      if (typeof payload === 'string' && payload) {
        dispatchBrowserShortcut(payload, handlersRef.current);
      }
    })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => {});

    return () => {
      disposed = true;
      window.removeEventListener('keydown', handleKeyDown);
      unlisten?.();
    };
  }, [enabled]);
}
