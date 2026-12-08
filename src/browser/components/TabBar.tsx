import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, PanelLeftClose, Plus } from 'lucide-react';
import { SidebarSearchInput } from '../../ui/SidebarSearchInput';
import type { BrowserTabInfo } from '../../ui/browserBridge';
import { responsiveCompactWidth, responsiveSidebarWidth } from '../browserUtils';
import { moveTabAcrossSections } from '../tabSections';
import { useTabDrag } from '../useTabDrag';
import { TabBarCompactHeader } from './TabBarCompactHeader';
import { TabBarTabList } from './TabBarTabList';
import { TabBarFooter } from './TabBarFooter';
import type { ResolvedToolbarAction } from '../hooks/useBrowserExtensionActions';
import { cn } from '@grove/ui';
import { useI18n } from '@grove/ui';

export interface BrowserBookmark {
  id: number;
  url: string;
  title: string;
  folder?: string;
  created_at?: number;
}

export interface TabBarProps {
  tabs: BrowserTabInfo[];
  activeTabId: number | null;
  onSelectTab: (tabId: number) => void;
  onCloseTab: (tabId: number) => void;
  onNewTab: () => void;
  /** Opens the Grove tab menu at the cursor; the view owns the overlay. */
  onTabContextMenu?: (tab: BrowserTabInfo, x: number, y: number) => void;
  /** Persists a new left-to-right tab order built by drag & drop. */
  onReorderTabs?: (order: number[]) => void;
  /** Updates a tab's pinned/essential state, optionally with a new order. */
  onSetTabPin?: (
    tabId: number,
    pinned: boolean,
    essential: boolean,
    order?: number[],
    hudMessage?: string
  ) => void;
  /** Tracks sidebar tab drag position for external drop zones (Split View). */
  onTabDragMove?: (info: { tabId: number; clientX: number; clientY: number } | null) => void;
  /** Handles dropping a dragged tab onto an external drop zone (Split View). */
  onTabExternalDrop?: (tabId: number, clientX: number, clientY: number) => boolean;
  isOpen: boolean;
  /** Current browser window width, used to keep the sidebar proportional. */
  viewportWidth?: number;
  /**
   * The renderer is floating above the page right now, so the sidebar has the
   * desktop behind it instead of the app background and needs to be opaque.
   */
  overlayMode?: boolean;
  bookmarks?: BrowserBookmark[];
  onSelectBookmark?: (url: string) => void;
  onRemoveBookmark?: (url: string) => void;
  onOpenSettings?: () => void;

  // Zen Browser Compact Mode props:
  compactMode?: boolean;
  /** Floats the expanded compact sidebar over renderer-owned pages (e.g. `about:newtab`). */
  compactFloating?: boolean;
  compactPinned?: boolean;
  onToggleCompactPin?: () => void;
  isCompactRevealed?: boolean;
  isCompactHiding?: boolean;
  compactSidebarWidth?: number | null;
  isResizingCompact?: boolean;
  onCompactResizeStart?: () => void;
  onCompactResizeChange?: (width: number) => void;
  onCompactResizeEnd?: () => void;
  onCompactResizeReset?: () => void;
  onCompactHoverEnter?: () => void;
  onCompactHoverLeave?: () => void;
  searchFocusedTrigger?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  isLoading?: boolean;
  onGoBack?: () => void;
  onGoForward?: () => void;
  onReload?: () => void;
  currentUrl?: string;
  onNavigate?: (url: string) => void;
  onToggleCompactMode?: () => void;
  onToggleForceDark?: () => void;
  isForceDark?: boolean;
  /** Extension-registered toolbar actions for the active page. */
  toolbarActions?: ResolvedToolbarAction[];
  adblockEnabled?: boolean;
  onToggleAdblock?: () => void;
  onOpenShortcuts?: () => void;
  progress?: number;
  showProgress?: boolean;
  findInPageOpen?: boolean;
  findQuery?: string;
  onFindQueryChange?: (q: string) => void;
  onFindNext?: () => void;
  onFindPrev?: () => void;
  onCloseFind?: () => void;
  onOpenQuickSearch?: () => void;
  onToggleSidebar?: () => void;
  hideTrafficLights?: boolean;
}

export function TabBar({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onTabContextMenu,
  onReorderTabs,
  onSetTabPin,
  onTabDragMove,
  onTabExternalDrop,
  isOpen,
  viewportWidth = typeof window === 'undefined' ? 1200 : window.innerWidth,
  overlayMode = false,
  bookmarks = [],
  onSelectBookmark,
  onRemoveBookmark,
  onOpenSettings,
  compactMode = false,
  compactFloating = false,
  compactPinned = false,
  onToggleCompactPin,
  isCompactRevealed = false,
  isCompactHiding = false,
  compactSidebarWidth = null,
  isResizingCompact = false,
  onCompactResizeStart,
  onCompactResizeChange,
  onCompactResizeEnd,
  onCompactResizeReset,
  onCompactHoverEnter,
  onCompactHoverLeave,
  searchFocusedTrigger,
  canGoBack = false,
  canGoForward = false,
  isLoading = false,
  onGoBack,
  onGoForward,
  onReload,
  currentUrl = '',
  onNavigate,
  onToggleCompactMode,
  onToggleForceDark,
  isForceDark = false,
  toolbarActions,
  adblockEnabled = true,
  onToggleAdblock,
  onOpenShortcuts,
  progress = 0,
  showProgress = false,
  findInPageOpen = false,
  findQuery = '',
  onFindQueryChange,
  onFindNext,
  onFindPrev,
  onCloseFind,
  onOpenQuickSearch,
  onToggleSidebar,
  hideTrafficLights,
}: TabBarProps) {
  const { t: _t } = useI18n(); const t = _t as (k: string, p?: any) => string;
  const [bookmarksExpanded, setBookmarksExpanded] = useState(false);
  const [tabFilter, setTabFilter] = useState('');
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [inputFocused, setInputFocused] = useState(false);
  const [copied, setCopied] = useState(false);
  const omniInputRef = useRef<HTMLInputElement>(null);
  const findInPageInputRef = useRef<HTMLInputElement>(null);

  const normalizedFilter = tabFilter.trim().toLowerCase();
  const filteredTabs = useMemo(
    () =>
      normalizedFilter
        ? tabs.filter(
          (t) =>
            (t.title ?? '').toLowerCase().includes(normalizedFilter) ||
            t.url.toLowerCase().includes(normalizedFilter)
        )
        : tabs,
    [tabs, normalizedFilter]
  );
  const filteredBookmarks = useMemo(
    () =>
      normalizedFilter
        ? bookmarks.filter(
          (b) =>
            (b.title ?? '').toLowerCase().includes(normalizedFilter) ||
            b.url.toLowerCase().includes(normalizedFilter)
        )
        : bookmarks,
    [bookmarks, normalizedFilter]
  );

  const draggingEnabled = Boolean(onReorderTabs || onSetTabPin) && !normalizedFilter;
  const { draggingId, dropTarget, setListElement, startDrag, consumeClickSuppression } = useTabDrag({
    onDrop: (tabId, targetSection, insertionIndex) => {
      const moved = moveTabAcrossSections(tabs, tabId, targetSection, insertionIndex);
      if (!moved.changed) return;
      if (moved.sectionChanged && onSetTabPin) {
        onSetTabPin(tabId, moved.pinned, moved.essential, moved.order);
      } else if (onReorderTabs) {
        onReorderTabs(moved.order);
      }
    },
    onDragMove: onTabDragMove,
    onExternalDrop: onTabExternalDrop,
  });

  useEffect(() => {
    if (!inputFocused) setUrlInput(currentUrl);
  }, [currentUrl, inputFocused]);

  useEffect(() => {
    if (searchFocusedTrigger) {
      omniInputRef.current?.focus();
      omniInputRef.current?.select();
    }
  }, [searchFocusedTrigger]);

  useEffect(() => {
    if (findInPageOpen) {
      setTimeout(() => {
        findInPageInputRef.current?.focus();
        findInPageInputRef.current?.select();
      }, 50);
    }
  }, [findInPageOpen]);

  if (!isOpen) return null;

  const isExpandedInCompact =
    compactPinned ||
    isCompactRevealed ||
    isCompactHiding ||
    isResizingCompact;

  if (compactMode && !isExpandedInCompact) {
    return (
      <aside
        onMouseEnter={onCompactHoverEnter}
        onMouseMove={onCompactHoverEnter}
        className="fixed left-0 top-0 bottom-0 w-4 z-30 opacity-0 pointer-events-auto cursor-default select-none"
        aria-hidden="true"
      />
    );
  }

  const resolvedCompactWidth =
    typeof compactSidebarWidth === 'number' && Number.isFinite(compactSidebarWidth)
      ? compactSidebarWidth
      : responsiveCompactWidth(viewportWidth);

  const handleCompactResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!compactMode || !onCompactResizeChange) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = resolvedCompactWidth;
    onCompactResizeStart?.();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore pointer capture errors in synthetic test environments */
    }
    const onMove = (ev: PointerEvent) => {
      onCompactResizeChange(startWidth + (ev.clientX - startX));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      onCompactResizeEnd?.();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleCopyUrl = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUrl) return;
    try {
      navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore clipboard errors */
    }
  };

  const handleOmnibarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || !onNavigate) return;
    onNavigate(urlInput.trim());
  };

  const handleMouseLeave = () => {
    if (compactMode && !compactPinned && !inputFocused && !isResizingCompact) {
      onCompactHoverLeave?.();
    }
  };

  const sidebarWidth = compactMode ? resolvedCompactWidth : responsiveSidebarWidth(viewportWidth);

  return (
    <aside
      data-browser-sidebar="true"
      onMouseEnter={onCompactHoverEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        alignSelf: 'flex-start',
        width: `${sidebarWidth}px`,
        height: compactMode ? 'calc(100% - 16px)' : '100%',
        marginTop: compactMode ? 8 : 0,
        marginLeft: compactMode ? 8 : 0,
        marginRight: compactMode ? 4 : 0,
        marginBottom: compactMode ? 8 : 0,
        borderRadius: compactMode ? 16 : 0,
      }}
      className={cn(
        compactMode
          ? compactFloating
            ? 'fixed left-0 top-0 bottom-0 flex shrink-0 flex-col border border-border/80 bg-card/85 shadow-2xl backdrop-blur-2xl overflow-hidden select-none z-40'
            : 'relative flex shrink-0 flex-col border border-border/80 bg-card/80 shadow-2xl backdrop-blur-2xl overflow-hidden select-none z-30'
          : 'flex shrink-0 flex-col select-none overflow-hidden bg-transparent z-30',
        overlayMode && !compactMode && 'bg-[rgba(244,244,247,0.34)] dark:bg-[rgba(15,15,18,0.58)]',
        compactMode
          ? isCompactHiding
            ? 'animate-out slide-out-to-left duration-200 ease-in fill-mode-forwards'
            : 'animate-in slide-in-from-left duration-200 ease-out'
          : ''
      )}
    >
      <div className="relative flex flex-col w-full h-full overflow-hidden">
        {compactMode ? (
          <TabBarCompactHeader
            compactNarrow={viewportWidth < 760}
            hideTrafficLights={hideTrafficLights}
            compactPinned={compactPinned}
            onToggleCompactPin={onToggleCompactPin}
            onToggleCompactMode={onToggleCompactMode}
            canGoBack={canGoBack}
            canGoForward={canGoForward}
            isLoading={isLoading}
            onGoBack={onGoBack}
            onGoForward={onGoForward}
            onReload={onReload}
            currentUrl={currentUrl}
            urlInput={urlInput}
            setUrlInput={setUrlInput}
            setInputFocused={setInputFocused}
            omniInputRef={omniInputRef}
            onOmnibarSubmit={handleOmnibarSubmit}
            copied={copied}
            onCopyUrl={handleCopyUrl}
            toolbarActions={toolbarActions}
            showProgress={showProgress}
            progress={progress}
            findInPageOpen={findInPageOpen}
            findQuery={findQuery}
            findInPageInputRef={findInPageInputRef}
            onFindQueryChange={onFindQueryChange}
            onFindNext={onFindNext}
            onFindPrev={onFindPrev}
            onCloseFind={onCloseFind}
          />
        ) : (
          <div className="flex h-10 items-center justify-between gap-1 px-2.5 shrink-0">
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-foreground">
              <Layers size={12} className="shrink-0 text-muted-foreground" />
              <span className="truncate">{t('browser.sidebar.tabsHeading')}</span>
              <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-mono text-muted-foreground">
                {tabs.length}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={onNewTab}
                title={t('browser.sidebar.newTabShortcut')}
                className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Plus size={14} />
              </button>
             
            </div>
          </div>
        )}

        <div className="shrink-0 px-2.5 pt-2 pb-1">
          <SidebarSearchInput
            value={tabFilter}
            onChange={setTabFilter}
            placeholder={t('browser.sidebar.filterPlaceholder')}
            ariaLabel={t('browser.sidebar.filterAria')}
            onOpenQuickSearch={onOpenQuickSearch}
          />
        </div>
        

        {compactMode && (
          <div className="px-2.5 pt-1 pb-1.5 shrink-0">
            <div className="flex items-center justify-between px-1 pb-1 text-[10px] font-bold tracking-wider text-muted-foreground/80 uppercase">
              <span>{t('browser.sidebar.spaceLabel')}</span>
              <span className="font-mono text-muted-foreground/60">
                {t('browser.sidebar.tabsCount', { count: tabs.length })}
              </span>
            </div>
            <button
              type="button"
              onClick={onNewTab}
              title={t('browser.sidebar.newTabShortcut')}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground border border-dashed border-border/70 hover:border-border/90"
            >
              <Plus size={13} className="shrink-0 text-muted-foreground" />
              <span>{t('browser.sidebar.newTabButton')}</span>
            </button>
          </div>
        )}

        <TabBarTabList
          tabs={filteredTabs}
          activeTabId={activeTabId}
          onSelectTab={onSelectTab}
          onCloseTab={onCloseTab}
          onNewTab={onNewTab}
          onTabContextMenu={onTabContextMenu}
          draggingEnabled={draggingEnabled}
          draggingId={draggingId}
          dropTarget={dropTarget}
          setListElement={setListElement}
          startDrag={startDrag}
          consumeClickSuppression={consumeClickSuppression}
          bookmarks={filteredBookmarks}
          bookmarksExpanded={
            bookmarksExpanded || (normalizedFilter.length > 0 && filteredBookmarks.length > 0)
          }
          onToggleBookmarks={() => setBookmarksExpanded((prev) => !prev)}
          onSelectBookmark={onSelectBookmark}
          onRemoveBookmark={onRemoveBookmark}
        />

        <TabBarFooter
          compactMode={compactMode}
          onOpenSettings={onOpenSettings}
          onToggleForceDark={onToggleForceDark}
          isForceDark={isForceDark}
          onToggleAdblock={onToggleAdblock}
          adblockEnabled={adblockEnabled}
          onOpenShortcuts={onOpenShortcuts}
        />
      </div>

      {compactMode && onCompactResizeChange && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t('browser.sidebar.resizeAria')}
          title={t('browser.sidebar.resizeTitle')}
          onPointerDown={handleCompactResizePointerDown}
          onDoubleClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onCompactResizeReset?.();
          }}
          className="group absolute inset-y-3 right-0 z-40 flex w-2 cursor-col-resize items-center justify-end pr-0.5 select-none"
        >
          <div
            className={cn(
              'h-full w-[3px] rounded-full transition-colors',
              isResizingCompact
                ? 'bg-foreground/35'
                : 'bg-transparent group-hover:bg-foreground/20'
            )}
          />
        </div>
      )}
    </aside>
  );
}
