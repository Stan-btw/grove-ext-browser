import React, { useMemo } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Globe,
  Home,
  Loader2,
  Pin,
  Settings,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { BrowserTabInfo } from '../../ui/browserBridge';
import { isNewTabUrl, isPreferencesUrl } from '../browserUtils';
import { partitionTabs, type TabSection } from '../tabSections';
import { TAB_ROW_ATTR, TAB_SECTION_ATTR, type TabDropTarget } from '../useTabDrag';
import { FaviconIcon } from './FaviconIcon';
import type { BrowserBookmark } from './TabBar';
import { useI18n } from '@grove/ui';

function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url || 'New Tab';
  }
}

function tabDisplayMeta(tab: BrowserTabInfo) {
  const isPref = isPreferencesUrl(tab.url);
  const isHome = isNewTabUrl(tab.url);
  const domain = isPref
    ? 'about:preferences'
    : isHome
      ? 'about:newtab'
      : extractDomain(tab.url);
  const title = isPref
    ? 'Settings'
    : isHome
      ? 'Nouvel onglet'
      : tab.title && tab.title !== 'New Tab'
        ? tab.title
        : domain;
  return { isPref, isHome, domain, title };
}

function shortcutBadgeLabel(visualIndex: number, totalTabs: number): string | null {
  if (visualIndex < 8) return String(visualIndex + 1);
  if (visualIndex === totalTabs - 1) return '9';
  return null;
}

export interface TabBarTabListProps {
  tabs: BrowserTabInfo[];
  activeTabId: number | null;
  onSelectTab: (tabId: number) => void;
  onCloseTab: (tabId: number) => void;
  onNewTab: () => void;
  onTabContextMenu?: (tab: BrowserTabInfo, x: number, y: number) => void;
  draggingEnabled: boolean;
  draggingId: number | null;
  dropTarget: TabDropTarget | null;
  setListElement: (el: HTMLDivElement | null) => void;
  startDrag: (e: React.PointerEvent, tabId: number) => void;
  consumeClickSuppression: () => boolean;
  bookmarks: BrowserBookmark[];
  bookmarksExpanded: boolean;
  onToggleBookmarks: () => void;
  onSelectBookmark?: (url: string) => void;
  onRemoveBookmark?: (url: string) => void;
}

function renderTabIcon(
  tab: BrowserTabInfo,
  isPref: boolean,
  isHome: boolean,
  title: string,
  size = 13
) {
  if (tab.is_loading) {
    return <Loader2 size={size} className="animate-spin" style={{ color: 'var(--accent)' }} />;
  }
  if (isPref) return <Settings size={size} className="text-primary-text" />;
  if (isHome) return <Home size={size} className="text-muted-foreground" />;
  return <FaviconIcon url={tab.url} title={title} />;
}

export function TabBarTabList({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onTabContextMenu,
  draggingEnabled,
  draggingId,
  dropTarget,
  setListElement,
  startDrag,
  consumeClickSuppression,
  bookmarks,
  bookmarksExpanded,
  onToggleBookmarks,
  onSelectBookmark,
  onRemoveBookmark,
}: TabBarTabListProps) {
  const { t: _t } = useI18n(); const t = _t as (k: string, p?: any) => string;
  const { essentials, pinned, normal, ordered } = useMemo(() => partitionTabs(tabs), [tabs]);
  const visualIndexById = useMemo(() => {
    const map = new Map<number, number>();
    ordered.forEach((tab, idx) => map.set(tab.id, idx));
    return map;
  }, [ordered]);

  const isDraggingAny = draggingId !== null;
  const showEssentialsSection = essentials.length > 0 || isDraggingAny;
  const showPinnedSection = pinned.length > 0 || isDraggingAny;

  const renderRow = (tab: BrowserTabInfo, section: TabSection, idxInSection: number, sectionLen: number) => {
    const isActive = tab.id === activeTabId;
    const { isPref, isHome, domain, title } = tabDisplayMeta(tab);
    const isDragging = draggingId === tab.id;
    const visualIdx = visualIndexById.get(tab.id) ?? 0;
    const badge = shortcutBadgeLabel(visualIdx, ordered.length);
    const isPinnedRow = section === 'pinned';
    const isDropBefore =
      isDraggingAny && dropTarget?.section === section && dropTarget.index === idxInSection;
    const isDropAfter =
      isDraggingAny &&
      dropTarget?.section === section &&
      dropTarget.index === sectionLen &&
      idxInSection === sectionLen - 1;

    return (
      <div
        key={tab.id}
        {...{ [TAB_ROW_ATTR]: '' }}
        onPointerDown={draggingEnabled ? (e) => startDrag(e, tab.id) : undefined}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onTabContextMenu?.(tab, e.clientX, e.clientY);
        }}
        onClick={() => {
          if (consumeClickSuppression()) return;
          onSelectTab(tab.id);
        }}
        role="button"
        tabIndex={0}
        aria-label={title}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSelectTab(tab.id);
        }}
        className={`group relative flex ${isPinnedRow ? 'h-8' : 'h-9.5'} w-full items-center gap-2 rounded-md px-2 text-[12px] transition-all ${
          isDragging
            ? 'cursor-grabbing bg-card/40 text-foreground shadow-lg ring-1 ring-primary/50 opacity-70'
            : 'cursor-pointer'
        } ${
          isActive
            ? 'bg-card/60 text-foreground shadow-xs font-semibold border border-border/80'
            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground border border-transparent'
        }`}
      >
        {isDropBefore && (
          <span
            className="pointer-events-none absolute inset-x-1 -top-[3px] h-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent)' }}
            aria-hidden="true"
          />
        )}
        {isDropAfter && (
          <span
            className="pointer-events-none absolute inset-x-1 -bottom-[3px] h-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent)' }}
            aria-hidden="true"
          />
        )}

        {badge ? (
          <span className="text-[10px] font-mono text-muted-foreground/60 w-3 shrink-0 text-center">
            {badge}
          </span>
        ) : (
          <span className="w-3 shrink-0" />
        )}

        <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground group-hover:text-foreground">
          {renderTabIcon(tab, isPref, isHome, title)}
        </span>

        <div className="flex-1 min-w-0 flex flex-col justify-center leading-tight">
          <span className="truncate text-[12px] font-medium text-foreground">{title}</span>
          {!isPinnedRow && domain !== title && (
            <span className="truncate text-[10px] text-muted-foreground/70 font-mono">
              {domain}
            </span>
          )}
        </div>

        {isPinnedRow && (
          <Pin
            size={10}
            className="shrink-0 text-muted-foreground/50 group-hover:hidden"
            aria-hidden="true"
          />
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCloseTab(tab.id);
          }}
          title={t('browser.sidebar.closeTabTitle')}
          aria-label={t('browser.sidebar.closeTabAria', { title })}
          className={`flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-opacity hover:bg-muted hover:text-foreground cursor-pointer ${
            isPinnedRow ? 'hidden group-hover:flex' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <X size={12} />
        </button>
      </div>
    );
  };

  return (
    <>
      <div ref={setListElement} className="flex-1 space-y-2 overflow-y-auto px-2 py-1">
        {showEssentialsSection && (
          <div
            {...{ [TAB_SECTION_ATTR]: 'essential' }}
            className={`rounded-lg transition-colors ${
              essentials.length === 0
                ? dropTarget?.section === 'essential'
                  ? 'border border-dashed border-foreground/40 bg-muted/60 px-2 py-1.5'
                  : 'border border-dashed border-border/60 bg-muted/20 px-2 py-1.5'
                : 'pb-1'
            }`}
          >
            {essentials.length > 0 ? (
              <div className="grid grid-cols-3 gap-1.5">
                {essentials.map((tab, idx) => {
                  const isActive = tab.id === activeTabId;
                  const { isPref, isHome, domain, title } = tabDisplayMeta(tab);
                  const isDragging = draggingId === tab.id;
                  const visualIdx = visualIndexById.get(tab.id) ?? 0;
                  const badge = shortcutBadgeLabel(visualIdx, ordered.length);
                  const isDropBefore =
                    isDraggingAny &&
                    dropTarget?.section === 'essential' &&
                    dropTarget.index === idx;
                  const isDropAfter =
                    isDraggingAny &&
                    dropTarget?.section === 'essential' &&
                    dropTarget.index === essentials.length &&
                    idx === essentials.length - 1;

                  return (
                    <div
                      key={tab.id}
                      {...{ [TAB_ROW_ATTR]: '' }}
                      onPointerDown={draggingEnabled ? (e) => startDrag(e, tab.id) : undefined}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onTabContextMenu?.(tab, e.clientX, e.clientY);
                      }}
                      onClick={() => {
                        if (consumeClickSuppression()) return;
                        onSelectTab(tab.id);
                      }}
                      role="button"
                      tabIndex={0}
                      title={`${title}${domain !== title ? ` · ${domain}` : ''}`}
                      aria-label={title}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') onSelectTab(tab.id);
                      }}
                      className={`group relative flex h-10 items-center justify-center rounded-lg border transition-all ${
                        isDragging
                          ? 'cursor-grabbing bg-card/40 shadow-lg ring-1 ring-primary/50 opacity-70'
                          : 'cursor-pointer'
                      } ${
                        isActive
                          ? 'bg-card/80 text-foreground border-border shadow-xs'
                          : 'bg-muted/35 text-muted-foreground border-border/40 hover:bg-muted/65 hover:text-foreground'
                      }`}
                    >
                      {isDropBefore && (
                        <span
                          className="pointer-events-none absolute inset-y-1 -left-[4px] w-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--accent)' }}
                          aria-hidden="true"
                        />
                      )}
                      {isDropAfter && (
                        <span
                          className="pointer-events-none absolute inset-y-1 -right-[4px] w-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--accent)' }}
                          aria-hidden="true"
                        />
                      )}
                      {badge && (
                        <span className="pointer-events-none absolute top-0.5 left-1 text-[9px] font-mono text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100">
                          {badge}
                        </span>
                      )}
                      <span className="flex size-5 items-center justify-center">
                        {renderTabIcon(tab, isPref, isHome, title, 15)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1.5 text-[10px] font-medium text-muted-foreground">
                <Star size={11} />
                <span>Essentiels</span>
              </div>
            )}
          </div>
        )}

        {showPinnedSection && (
          <div
            {...{ [TAB_SECTION_ATTR]: 'pinned' }}
            className={`space-y-0.5 ${
              essentials.length > 0 ? 'border-t border-border/50 pt-2' : ''
            } ${
              pinned.length === 0
                ? dropTarget?.section === 'pinned'
                  ? 'rounded-lg border border-dashed border-foreground/40 bg-muted/60 px-2 py-1.5'
                  : 'rounded-lg border border-dashed border-border/60 bg-muted/20 px-2 py-1.5'
                : ''
            }`}
          >
            {pinned.length > 0 ? (
              pinned.map((tab, idx) => renderRow(tab, 'pinned', idx, pinned.length))
            ) : (
              <div className="flex items-center justify-center gap-1.5 text-[10px] font-medium text-muted-foreground">
                <Pin size={11} />
                <span>{t('browser.sidebar.pinnedEmpty')}</span>
              </div>
            )}
          </div>
        )}

        <div
          {...{ [TAB_SECTION_ATTR]: 'normal' }}
          className={`space-y-1 ${
            essentials.length > 0 || pinned.length > 0 ? 'border-t border-border/50 pt-2' : ''
          }`}
        >
          {normal.map((tab, idx) => renderRow(tab, 'normal', idx, normal.length))}
          {normal.length === 0 && isDraggingAny && (
            <div
              className={`flex items-center justify-center rounded-lg border border-dashed px-2 py-2 text-[10px] font-medium text-muted-foreground transition-colors ${
                dropTarget?.section === 'normal'
                  ? 'border-foreground/40 bg-muted/60'
                  : 'border-border/60 bg-muted/20'
              }`}
            >
              {t('browser.sidebar.openTabsEmpty')}
            </div>
          )}
        </div>

        {tabs.length === 0 && (
          <div className="flex flex-col items-center justify-center p-6 text-center text-muted-foreground">
            <Globe size={24} className="mb-2 opacity-40 text-muted-foreground" />
            <p className="text-xs">{t('browser.sidebar.noOpenTabs')}</p>
            <button
              type="button"
              onClick={onNewTab}
              className="mt-2 text-[11px] text-primary-text hover:underline font-medium cursor-pointer"
            >
              {t('browser.sidebar.openATab')}
            </button>
          </div>
        )}
      </div>

      {bookmarks.length > 0 && (
        <div className="shrink-0 border-t border-border/60 bg-card/20">
          <button
            type="button"
            onClick={onToggleBookmarks}
            className="flex w-full items-center justify-between px-3 py-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase hover:text-foreground transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              {bookmarksExpanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
              <span>{t('browser.sidebar.bookmarksHeading')}</span>
              <span className="rounded-full bg-muted px-1.5 py-0.2 text-[9px] font-mono text-muted-foreground">
                {bookmarks.length}
              </span>
            </div>
          </button>

          {bookmarksExpanded && (
            <div className="max-h-36 space-y-0.5 overflow-y-auto px-2 pb-2">
              {bookmarks.map((b) => (
                <div
                  key={b.id}
                  onClick={() => onSelectBookmark?.(b.url)}
                  className="group flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-[11px] text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-all"
                  title={b.url}
                >
                  <FaviconIcon url={b.url} title={b.title} />
                  <span className="truncate flex-1 text-left">
                    {b.title || extractDomain(b.url)}
                  </span>
                  {onRemoveBookmark && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveBookmark(b.url);
                      }}
                      title={t('browser.sidebar.removeBookmark')}
                      className="flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                    >
                      <Trash2 size={10} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
