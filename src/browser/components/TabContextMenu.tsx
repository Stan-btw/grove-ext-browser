import {
  Bookmark,
  BookmarkMinus,
  BookPlus,
  Code2,
  Columns2,
  Copy,
  CopyPlus,
  Link2,
  PanelRightClose,
  Pin,
  PinOff,
  RefreshCw,
  RotateCw,
  Send,
  Sparkles,
  Star,
  StarOff,
  X,
} from 'lucide-react';
import { ContextMenu, useI18n, type ContextMenuEntry } from '@grove/ui';
import type { BrowserTabInfo } from '../../ui/browserBridge';
import { extractDomain } from '../browserUtils';

type TranslateFn = (key: string, params?: Record<string, unknown>) => string;

export interface TabContextMenuState {
  tab: BrowserTabInfo;
  isBookmarked: boolean;
  isInLibrary?: boolean;
  /** Disables "close the others" when this is the only tab. */
  hasOtherTabs: boolean;
  /** Disables "close to the right" on the last tab. */
  hasTabsToRight: boolean;
  /** Internal pages have no live document to reload. */
  canReload: boolean;
  /** Whether this tab can be opened in Split View alongside the active tab. */
  canSplit?: boolean;
  /** Whether this tab is currently shown in Split View. */
  isInSplit?: boolean;
}

export interface TabContextMenuActions {
  duplicate: () => void;
  togglePin?: () => void;
  toggleEssential?: () => void;
  toggleSplit?: () => void;
  reload: () => void;
  reloadSkipCache: () => void;
  copyUrl: () => void;
  copyTitle: () => void;
  toggleBookmark: () => void;
  addToLibrary?: () => void;
  close: () => void;
  closeOthers: () => void;
  closeToRight: () => void;
  inspect?: () => void;
}

export function buildTabContextMenuEntries(
  state: TabContextMenuState,
  actions: TabContextMenuActions,
  extensionMenuItems?: ContextMenuEntry[],
  t: TranslateFn = (k) => k
): ContextMenuEntry[] {
  const { tab } = state;
  const canBookmark = /^https?:\/\//i.test(tab.url);
  const isPinned = Boolean(tab.pinned && !tab.essential);
  const isEssential = Boolean(tab.essential);

  const pinEntries: ContextMenuEntry[] = [];
  if (actions.togglePin) {
    pinEntries.push({
      type: 'item',
      label: isEssential
        ? t('browser.tabMenu.moveToPinned')
        : isPinned
          ? t('browser.tabMenu.unpinTab')
          : t('browser.tabMenu.pinTab'),
      icon: isPinned ? <PinOff size={13} /> : <Pin size={13} />,
      sfSymbol: isPinned ? 'pin.slash' : 'pin',
      shortcut: '⌘⌥P',
      onSelect: actions.togglePin,
    });
  }
  if (actions.toggleEssential) {
    pinEntries.push({
      type: 'item',
      label: isEssential
        ? t('browser.tabMenu.removeFromEssentials')
        : t('browser.tabMenu.addToEssentials'),
      icon: isEssential ? <StarOff size={13} /> : <Star size={13} />,
      sfSymbol: isEssential ? 'star.slash' : 'star',
      onSelect: actions.toggleEssential,
    });
  }
  if (actions.toggleSplit) {
    pinEntries.push({
      type: 'item',
      label: state.isInSplit
        ? t('browser.tabMenu.exitSplitView')
        : t('browser.tabMenu.openInSplitView'),
      icon: <Columns2 size={13} />,
      sfSymbol: 'rectangle.split.2x1',
      disabled: !state.isInSplit && !state.canSplit,
      onSelect: actions.toggleSplit,
    });
  }

  const quickActions: ContextMenuEntry[] = [
    {
      type: 'item',
      label: state.isBookmarked
        ? t('browser.tabMenu.removeBookmark')
        : t('browser.tabMenu.addBookmark'),
      icon: state.isBookmarked ? <BookmarkMinus size={13} /> : <Bookmark size={13} />,
      sfSymbol: state.isBookmarked ? 'bookmark.slash' : 'bookmark',
      disabled: !canBookmark,
      onSelect: actions.toggleBookmark,
    },
    {
      type: 'item',
      label: t('browser.tabMenu.reloadSkipCache'),
      icon: <RefreshCw size={13} />,
      sfSymbol: 'arrow.2.circlepath',
      shortcut: '⇧⌘R',
      disabled: !state.canReload,
      onSelect: actions.reloadSkipCache,
    },
    ...(actions.inspect
      ? [
          { type: 'separator' } as const,
          {
            type: 'item' as const,
            label: t('browser.tabMenu.inspectTab'),
            icon: <Code2 size={13} />,
            sfSymbol: 'chevron.left.forwardslash.chevron.right',
            shortcut: '⌥⌘I',
            onSelect: actions.inspect,
          },
        ]
      : []),
  ];

  const closeBatchEntries: ContextMenuEntry[] = [
    {
      type: 'item',
      label: t('browser.tabMenu.closeOtherTabs'),
      icon: <X size={13} />,
      sfSymbol: 'xmark.circle',
      disabled: !state.hasOtherTabs,
      onSelect: actions.closeOthers,
    },
    {
      type: 'item',
      label: t('browser.tabMenu.closeTabsToRight'),
      icon: <PanelRightClose size={13} />,
      sfSymbol: 'arrow.right.to.line',
      disabled: !state.hasTabsToRight,
      onSelect: actions.closeToRight,
    },
  ];

  return [
    ...pinEntries,
    ...(pinEntries.length > 0 ? [{ type: 'separator' } as const] : []),
    {
      type: 'actions',
      showLabels: true,
      items: [
        {
          icon: <RotateCw size={12} />,
          sfSymbol: 'arrow.clockwise',
          label: t('browser.tabMenu.reload'),
          title: t('browser.tabMenu.reloadTabTitle'),
          disabled: !state.canReload,
          onSelect: actions.reload,
        },
        {
          icon: <CopyPlus size={12} />,
          sfSymbol: 'plus.square.on.square',
          label: t('browser.tabMenu.duplicate'),
          title: t('browser.tabMenu.duplicateTabTitle'),
          onSelect: actions.duplicate,
        },
      ],
    },
    { type: 'separator' },
    {
      type: 'submenu',
      label: t('browser.tabMenu.copy'),
      icon: <Copy size={13} />,
      sfSymbol: 'doc.on.doc',
      entries: [
        {
          type: 'item',
          label: t('browser.tabMenu.copyUrl'),
          icon: <Link2 size={13} />,
          sfSymbol: 'link',
          onSelect: actions.copyUrl,
        },
        {
          type: 'item',
          label: t('browser.tabMenu.copyTitle'),
          icon: <Copy size={13} />,
          sfSymbol: 'doc.on.doc',
          onSelect: actions.copyTitle,
        },
      ],
    },
    ...(extensionMenuItems && extensionMenuItems.length > 0
      ? [
          {
            type: 'submenu' as const,
            label: t('browser.tabMenu.sendTo'),
            icon: <Send size={13} />,
            sfSymbol: 'paperplane',
            entries: extensionMenuItems,
          },
        ]
      : !extensionMenuItems && actions.addToLibrary
        ? [
            {
              type: 'item' as const,
              label: state.isInLibrary
                ? t('browser.tabMenu.alreadyInLibrary')
                : t('browser.tabMenu.addToLibrary'),
              icon: <BookPlus size={13} />,
              sfSymbol: 'book.closed',
              disabled: !canBookmark || Boolean(state.isInLibrary),
              onSelect: actions.addToLibrary,
            },
          ]
        : []),
    {
      type: 'submenu',
      label: t('browser.tabMenu.quickActions'),
      icon: <Sparkles size={13} />,
      sfSymbol: 'sparkles',
      entries: quickActions,
    },
    { type: 'separator' },
    {
      type: 'submenu',
      label: t('browser.tabMenu.closeMoreTabs'),
      icon: <PanelRightClose size={13} />,
      sfSymbol: 'arrow.right.to.line',
      entries: closeBatchEntries,
    },
    {
      type: 'item',
      label: isEssential ? t('browser.tabMenu.closePermanently') : t('browser.tabMenu.closeTab'),
      icon: <X size={13} />,
      sfSymbol: 'xmark',
      shortcut: isEssential ? undefined : '⌘W',
      danger: true,
      onSelect: actions.close,
    },
  ];
}

/** Tab labels can be empty on a fresh tab; fall back to the hostname. */
export function tabMenuTitle(tab: BrowserTabInfo): string {
  return tab.title && tab.title !== 'New Tab' ? tab.title : extractDomain(tab.url);
}

export function TabContextMenu({
  x,
  y,
  state,
  actions,
  extensionMenuItems,
  onClose,
}: {
  x: number;
  y: number;
  state: TabContextMenuState;
  actions: TabContextMenuActions;
  extensionMenuItems?: ContextMenuEntry[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <ContextMenu
      x={x}
      y={y}
      entries={buildTabContextMenuEntries(state, actions, extensionMenuItems, t)}
      onClose={onClose}
    />
  );
}
