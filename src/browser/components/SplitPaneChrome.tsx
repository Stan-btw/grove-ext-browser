import React from 'react';
import { ArrowLeftRight, Columns2, X } from 'lucide-react';
import type { BrowserTabInfo } from '../../ui/browserBridge';
import { extractDomain } from '../browserUtils';
import {
  SPLIT_DIVIDER_PX,
  SPLIT_PANE_HEADER_PX,
  clampSplitRatio,
  type SplitViewState,
} from '../splitLayout';
import { FaviconIcon } from './FaviconIcon';
import { useI18n } from '@grove/ui';

export interface SplitPaneChromeProps {
  splitView: SplitViewState | null;
  leftTab?: BrowserTabInfo;
  rightTab?: BrowserTabInfo;
  splitDropSide: 'left' | 'right' | null;
  isDraggingDivider: boolean;
  onFocusPane: (pane: 0 | 1) => void;
  onRatioChange: (ratio: number) => void;
  onDividerDragChange: (dragging: boolean) => void;
  onSwapPanes: () => void;
  onUnsplit: () => void;
}

function paneLabel(
  tab: BrowserTabInfo | undefined,
  t: (key: string) => string
): string {
  if (!tab) return t('browser.split.tabFallback');
  return tab.title && tab.title !== 'New Tab' ? tab.title : extractDomain(tab.url);
}

export function SplitPaneChrome({
  splitView,
  leftTab,
  rightTab,
  splitDropSide,
  isDraggingDivider,
  onFocusPane,
  onRatioChange,
  onDividerDragChange,
  onSwapPanes,
  onUnsplit,
}: SplitPaneChromeProps) {
  const { t: translate } = useI18n();
  const handleDividerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitView) return;
    const container = e.currentTarget.parentElement;
    if (!container) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = container.getBoundingClientRect();
    onDividerDragChange(true);

    const onMove = (ev: PointerEvent) => {
      if (rect.width <= SPLIT_DIVIDER_PX) return;
      const nextRatio = (ev.clientX - rect.left) / rect.width;
      onRatioChange(clampSplitRatio(nextRatio));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      onDividerDragChange(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <>
      {splitDropSide && (
        <div
          data-testid={`split-drop-zone-${splitDropSide}`}
          className="pointer-events-none absolute inset-0 z-40 flex p-2"
        >
          <div
            className={`flex h-full w-1/2 items-center justify-center rounded-xl border-2 border-dashed transition-all ${
              splitDropSide === 'left'
                ? 'border-foreground/50 bg-card/75 backdrop-blur-md'
                : 'border-transparent bg-transparent'
            }`}
          >
            {splitDropSide === 'left' && (
              <div className="flex items-center gap-2 rounded-lg bg-card/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-lg ring-1 ring-border">
                <Columns2 size={14} />
                <span>{translate('browser.split.openLeft')}</span>
              </div>
            )}
          </div>
          <div
            className={`flex h-full w-1/2 items-center justify-center rounded-xl border-2 border-dashed transition-all ${
              splitDropSide === 'right'
                ? 'border-foreground/50 bg-card/75 backdrop-blur-md'
                : 'border-transparent bg-transparent'
            }`}
          >
            {splitDropSide === 'right' && (
              <div className="flex items-center gap-2 rounded-lg bg-card/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-lg ring-1 ring-border">
                <Columns2 size={14} />
                <span>{translate('browser.split.openRight')}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {splitView && (
        <>
          <div
            data-testid="split-pane-header"
            style={{ height: `${SPLIT_PANE_HEADER_PX}px` }}
            className="flex w-full shrink-0 items-center border-b border-border/60 bg-card/70 px-1.5 text-[11px] select-none"
          >
            <button
              type="button"
              data-testid="split-pane-tab-0"
              onClick={() => onFocusPane(0)}
              style={{ width: `calc(${splitView.ratio * 100}% - ${SPLIT_DIVIDER_PX / 2}px)` }}
              className={`flex h-6 min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-left transition-colors ${
                splitView.activePane === 0
                  ? 'bg-muted/80 font-semibold text-foreground ring-1 ring-border/80'
                  : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
              }`}
            >
              <span
                className={`size-1.5 shrink-0 rounded-full ${
                  splitView.activePane === 0 ? 'bg-foreground' : 'bg-muted-foreground/30'
                }`}
              />
              {leftTab && <FaviconIcon url={leftTab.url} title={paneLabel(leftTab, translate)} size={12} />}
              <span className="truncate">{paneLabel(leftTab, translate)}</span>
            </button>

            <div style={{ width: `${SPLIT_DIVIDER_PX}px` }} className="shrink-0" />

            <button
              type="button"
              data-testid="split-pane-tab-1"
              onClick={() => onFocusPane(1)}
              className={`flex h-6 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-2 text-left transition-colors ${
                splitView.activePane === 1
                  ? 'bg-muted/80 font-semibold text-foreground ring-1 ring-border/80'
                  : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
              }`}
            >
              <span
                className={`size-1.5 shrink-0 rounded-full ${
                  splitView.activePane === 1 ? 'bg-foreground' : 'bg-muted-foreground/30'
                }`}
              />
              {rightTab && <FaviconIcon url={rightTab.url} title={paneLabel(rightTab, translate)} size={12} />}
              <span className="truncate">{paneLabel(rightTab, translate)}</span>
            </button>

            <div className="ml-1 flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={onSwapPanes}
                title={translate('browser.split.swapPanes')}
                aria-label={translate('browser.split.swapPanes')}
                className="flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ArrowLeftRight size={11} />
              </button>
              <button
                type="button"
                onClick={onUnsplit}
                title={translate('browser.split.exitSplit')}
                aria-label={translate('browser.split.exitSplit')}
                className="flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X size={12} />
              </button>
            </div>
          </div>

          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={translate('browser.split.resizePanes')}
            title={translate('browser.split.resizeHint')}
            data-testid="split-pane-divider"
            onPointerDown={handleDividerPointerDown}
            onDoubleClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRatioChange(0.5);
            }}
            style={{
              left: `calc(${splitView.ratio * 100}% - ${SPLIT_DIVIDER_PX / 2}px)`,
              top: `${SPLIT_PANE_HEADER_PX}px`,
              width: `${SPLIT_DIVIDER_PX}px`,
            }}
            className="group absolute bottom-0 z-30 flex cursor-col-resize items-center justify-center select-none"
          >
            <div
              className={`h-full w-[2px] rounded-full transition-colors ${
                isDraggingDivider
                  ? 'bg-foreground/50'
                  : 'bg-border/80 group-hover:bg-foreground/35'
              }`}
            />
          </div>
        </>
      )}
    </>
  );
}
