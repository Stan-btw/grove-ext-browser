import type { ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkMinus,
  BookPlus,
  ClipboardPaste,
  Code2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Moon,
  Printer,
  RefreshCw,
  RotateCw,
  Scissors,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { ContextMenu, useI18n, type ContextMenuEntry } from '@grove/ui';
import type { PageContextMenuPayload } from '../../ui/browserBridge';

type TranslateFn = (key: string, params?: Record<string, unknown>) => string;

export interface PageContextMenuState {
  canGoBack: boolean;
  canGoForward: boolean;
  isBookmarked: boolean;
  isInLibrary?: boolean;
  isForceDark: boolean;
}

export interface PageContextMenuActions {
  openLinkInNewTab: (url: string) => void;
  openLinkExternally: (url: string) => void;
  openImageInNewTab: (url: string) => void;
  copy: (text: string, message?: string) => void;
  searchSelection: (text: string) => void;
  cutSelection: () => void;
  paste: () => void;
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  reloadSkipCache: () => void;
  copyPageUrl: () => void;
  toggleBookmark: () => void;
  addToLibrary?: () => void;
  findInPage: () => void;
  toggleForceDark: () => void;
  printPage: () => void;
  openPageExternally: () => void;
  inspectElement: () => void;
}

/** `Rechercher « … »` must stay on one short row, even for a long sentence. */
export function quoteSelection(text: string): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  return compact.length <= 28 ? compact : `${compact.slice(0, 28)}…`;
}

/**
 * Entries for the right-click menu shown over page content.
 *
 * Mirrors the Files context menu layout: contextual primary actions at the top,
 * compact horizontal rows for navigation and clipboard actions, grouped submenus
 * (`Envoyer vers`, `Actions rapides`), and developer tools at the bottom.
 */
export function buildPageContextMenuEntries(
  payload: PageContextMenuPayload,
  state: PageContextMenuState,
  actions: PageContextMenuActions,
  extensionMenuItems?: ContextMenuEntry[],
  t: TranslateFn = (k) => k
): ContextMenuEntry[] {
  const entries: ContextMenuEntry[] = [];

  if (payload.linkUrl) {
    const url = payload.linkUrl;
    entries.push(
      {
        type: 'item',
        label: t('browser.pageMenu.openLinkNewTab'),
        icon: <ExternalLink size={13} />,
        onSelect: () => actions.openLinkInNewTab(url),
      },
      {
        type: 'item',
        label: t('browser.pageMenu.copyLinkAddress'),
        icon: <Link2 size={13} />,
        onSelect: () => actions.copy(url, t('browser.pageMenu.linkCopied')),
      },
      {
        type: 'item',
        label: t('browser.pageMenu.openLinkExternal'),
        icon: <ExternalLink size={13} />,
        onSelect: () => actions.openLinkExternally(url),
      },
      { type: 'separator' }
    );
  }

  if (payload.imageUrl) {
    const url = payload.imageUrl;
    entries.push(
      {
        type: 'item',
        label: t('browser.pageMenu.openImageNewTab'),
        icon: <ImageIcon size={13} />,
        onSelect: () => actions.openImageInNewTab(url),
      },
      {
        type: 'item',
        label: t('browser.pageMenu.copyImageAddress'),
        icon: <Link2 size={13} />,
        onSelect: () => actions.copy(url, t('browser.pageMenu.imageAddressCopied')),
      },
      { type: 'separator' }
    );
  }

  if (payload.selectionText) {
    const text = payload.selectionText;
    entries.push({
      type: 'item',
      label: t('browser.pageMenu.searchSelection', { text: quoteSelection(text) }),
      icon: <Search size={13} />,
      onSelect: () => actions.searchSelection(text),
    });
  }

  if (payload.selectionText || payload.isEditable) {
    const clipboardItems: Array<{
      icon: ReactNode;
      label: string;
      title?: string;
      disabled?: boolean;
      onSelect: () => void;
    }> = [];
    if (payload.selectionText) {
      const text = payload.selectionText;
      clipboardItems.push({
        icon: <Copy size={12} />,
        label: t('browser.pageMenu.copy'),
        title: t('browser.pageMenu.copySelectionTitle'),
        onSelect: () => actions.copy(text, t('browser.pageMenu.selectionCopied')),
      });
    }
    if (payload.isEditable) {
      clipboardItems.push(
        {
          icon: <Scissors size={12} />,
          label: t('browser.pageMenu.cut'),
          title: t('browser.pageMenu.cutTitle'),
          disabled: !payload.selectionText,
          onSelect: actions.cutSelection,
        },
        {
          icon: <ClipboardPaste size={12} />,
          label: t('browser.pageMenu.paste'),
          title: t('browser.pageMenu.pasteTitle'),
          onSelect: actions.paste,
        }
      );
    }
    entries.push(
      { type: 'actions', showLabels: true, items: clipboardItems },
      { type: 'separator' }
    );
  }

  const quickActions: ContextMenuEntry[] = [
    {
      type: 'item',
      label: t('browser.pageMenu.findInPage'),
      icon: <Search size={13} />,
      shortcut: '⌘F',
      onSelect: actions.findInPage,
    },
    {
      type: 'item',
      label: t('browser.pageMenu.reloadSkipCache'),
      icon: <RefreshCw size={13} />,
      shortcut: '⇧⌘R',
      onSelect: actions.reloadSkipCache,
    },
    {
      type: 'item',
      label: state.isForceDark
        ? t('browser.pageMenu.disableForceDark')
        : t('browser.pageMenu.enableForceDark'),
      icon: <Moon size={13} />,
      onSelect: actions.toggleForceDark,
    },
    { type: 'separator' },
    {
      type: 'item',
      label: t('browser.pageMenu.openExternalBrowser'),
      icon: <ExternalLink size={13} />,
      onSelect: actions.openPageExternally,
    },
    {
      type: 'item',
      label: t('browser.pageMenu.print'),
      icon: <Printer size={13} />,
      shortcut: '⌘P',
      onSelect: actions.printPage,
    },
  ];

  entries.push(
    {
      type: 'actions',
      showLabels: true,
      items: [
        {
          icon: <ArrowLeft size={12} />,
          label: t('browser.pageMenu.back'),
          disabled: !state.canGoBack,
          onSelect: actions.goBack,
        },
        {
          icon: <ArrowRight size={12} />,
          label: t('browser.pageMenu.forward'),
          disabled: !state.canGoForward,
          onSelect: actions.goForward,
        },
        {
          icon: <RotateCw size={12} />,
          label: t('browser.pageMenu.reload'),
          title: t('browser.pageMenu.reloadTitle'),
          onSelect: actions.reload,
        },
      ],
    },
    { type: 'separator' },
    {
      type: 'item',
      label: state.isBookmarked
        ? t('browser.pageMenu.removeBookmark')
        : t('browser.pageMenu.addBookmark'),
      icon: state.isBookmarked ? <BookmarkMinus size={13} /> : <Bookmark size={13} />,
      onSelect: actions.toggleBookmark,
    },
    ...(extensionMenuItems && extensionMenuItems.length > 0
      ? [
          {
            type: 'submenu' as const,
            label: t('browser.pageMenu.sendTo'),
            icon: <Send size={13} />,
            entries: extensionMenuItems,
          },
        ]
      : !extensionMenuItems && actions.addToLibrary
        ? [
            {
              type: 'item' as const,
              label: state.isInLibrary
                ? t('browser.pageMenu.alreadyInLibrary')
                : t('browser.pageMenu.addToLibrary'),
              icon: <BookPlus size={13} />,
              disabled: Boolean(state.isInLibrary),
              onSelect: actions.addToLibrary,
            },
          ]
        : []),
    {
      type: 'submenu',
      label: t('browser.pageMenu.quickActions'),
      icon: <Sparkles size={13} />,
      entries: quickActions,
    },
    { type: 'separator' },
    {
      type: 'item',
      label: t('browser.pageMenu.copyPageUrl'),
      icon: <Link2 size={13} />,
      onSelect: actions.copyPageUrl,
    },
    {
      type: 'item',
      label: t('browser.pageMenu.inspectElement'),
      icon: <Code2 size={13} />,
      shortcut: '⌥⌘I',
      onSelect: actions.inspectElement,
    }
  );

  return entries;
}

export function PageContextMenu({
  x,
  y,
  payload,
  state,
  actions,
  extensionMenuItems,
  onClose,
}: {
  x: number;
  y: number;
  payload: PageContextMenuPayload;
  state: PageContextMenuState;
  actions: PageContextMenuActions;
  extensionMenuItems?: ContextMenuEntry[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <ContextMenu
      x={x}
      y={y}
      entries={buildPageContextMenuEntries(payload, state, actions, extensionMenuItems, t)}
      onClose={onClose}
    />
  );
}
