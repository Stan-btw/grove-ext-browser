/// <reference types="vite/client" />

declare module '@grove/ui' {
  import type { ComponentType, ReactNode } from 'react';
  export interface ContextMenuEntry {
    type?: 'item' | 'separator' | 'submenu' | 'header' | 'label' | 'actions';
    label?: string;
    title?: string;
    showLabels?: boolean;
    icon?: ReactNode;
    sfSymbol?: string;
    shortcut?: string;
    disabled?: boolean;
    danger?: boolean;
    onClick?: () => void;
    onSelect?: () => void;
    items?: ContextMenuEntry[];
    entries?: ContextMenuEntry[];
  }
  export const WindowFrame: ComponentType<Record<string, unknown>>;
  export const BentoCard: ComponentType<Record<string, unknown>>;
  export const Button: ComponentType<Record<string, unknown>>;
  export const Input: ComponentType<Record<string, unknown>>;
  export const Switch: ComponentType<Record<string, unknown>>;
  export const ContextMenu: ComponentType<Record<string, unknown>>;
  export function openNativeContextMenu(entries: ContextMenuEntry[]): Promise<boolean>;
  export function useI18n(): {
    locale: string;
    t: (key: string, params?: Record<string, unknown>) => string;
    formatDate: (
      value: Date | number | string,
      options?: Intl.DateTimeFormatOptions
    ) => string;
  };
  export function cn(...inputs: unknown[]): string;
}

interface Window {
  grove?: any;
}
