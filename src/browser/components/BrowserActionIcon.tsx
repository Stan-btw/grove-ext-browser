import React from 'react';
import {
  BookMarked,
  BookOpen,
  BookPlus,
  ExternalLink,
  MessageSquare,
  Palette,
  Share2,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  BrowserAction,
  BrowserActionContext,
  BrowserActionIcon as BrowserActionIconType,
} from '../../types';
import type { ContextMenuEntry } from '@grove/ui';
import {
  isBrowserActionActive,
  resolveBrowserActionLabel,
} from '../../ui/browserActionsRegistry';

export function BrowserActionIcon({
  icon,
  size = 13,
  className = 'shrink-0',
}: {
  icon: BrowserActionIconType;
  size?: number;
  className?: string;
}) {
  switch (icon) {
    case 'book-plus':
      return <BookPlus size={size} className={className} />;
    case 'book-marked':
      return <BookMarked size={size} className={className} />;
    case 'canva':
      return <Palette size={size} className={className} />;
    case 'message':
      return <MessageSquare size={size} className={className} />;
    case 'thoughts':
    case 'sparkle':
      return <Sparkles size={size} className={className} />;
    case 'vault':
      return <BookOpen size={size} className={className} />;
    case 'share':
      return <Share2 size={size} className={className} />;
    case 'quicklink':
      return <Zap size={size} className={className} />;
    default:
      return <ExternalLink size={size} className={className} />;
  }
}

export function buildBrowserActionMenuEntries(
  actions: BrowserAction[],
  ctx: BrowserActionContext,
  onAfterRun?: () => void
): ContextMenuEntry[] {
  return actions.map((action) => {
    const active = isBrowserActionActive(action, ctx);
    const iconName = active && action.activeIcon ? action.activeIcon : action.icon;
    return {
      type: 'item',
      label: resolveBrowserActionLabel(action, ctx),
      icon: <BrowserActionIcon icon={iconName} size={13} />,
      disabled: Boolean(active && action.disableWhenActive),
      onSelect: () => {
        void Promise.resolve(action.run(ctx)).finally(() => onAfterRun?.());
      },
    };
  });
}
