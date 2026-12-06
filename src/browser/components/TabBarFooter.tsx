import { Keyboard, Moon, Settings, Shield } from 'lucide-react';
import { useI18n } from '@grove/ui';

export interface TabBarFooterProps {
  compactMode: boolean;
  onOpenSettings?: () => void;
  onToggleForceDark?: () => void;
  isForceDark: boolean;
  onToggleAdblock?: () => void;
  adblockEnabled: boolean;
  onOpenShortcuts?: () => void;
}

export function TabBarFooter({
  compactMode,
  onOpenSettings,
  onToggleForceDark,
  isForceDark,
  onToggleAdblock,
  adblockEnabled,
  onOpenShortcuts,
}: TabBarFooterProps) {
  const { t: _t } = useI18n(); const t = _t as (k: string, p?: any) => string;
  if (compactMode) {
    return (
      <div className="mt-auto border-t border-border/50 p-2 shrink-0 flex items-center justify-between gap-1">
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            title={t('browser.footer.settingsShortcutTitle')}
            className="flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <Settings size={14} />
          </button>
        )}
        {onToggleForceDark && (
          <button
            type="button"
            onClick={onToggleForceDark}
            title={
              isForceDark
                ? t('browser.footer.disableForceDark')
                : t('browser.footer.enableForceDark')
            }
            className={`flex size-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              isForceDark
                ? 'bg-primary/20 text-primary-text'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <Moon size={14} />
          </button>
        )}
        {onToggleAdblock && (
          <button
            type="button"
            onClick={onToggleAdblock}
            title={adblockEnabled ? t('browser.footer.adblockOn') : t('browser.footer.adblockOff')}
            className={`flex size-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              adblockEnabled
                ? 'text-emerald-500 hover:bg-muted'
                : 'text-muted-foreground/50 hover:bg-muted'
            }`}
          >
            <Shield size={14} />
          </button>
        )}
        {onOpenShortcuts && (
          <button
            type="button"
            onClick={onOpenShortcuts}
            title={t('browser.footer.shortcutsTitle')}
            className="flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <Keyboard size={14} />
          </button>
        )}
      </div>
    );
  }

  if (!onOpenSettings) return null;

  return (
    <div className="mt-auto border-t border-border/50 p-2 shrink-0">
      <button
        type="button"
        onClick={onOpenSettings}
        className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-xs text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
        title={t('browser.footer.browserSettingsTitle')}
      >
        <Settings size={14} className="shrink-0 text-muted-foreground" />
        <span className="truncate font-medium">{t('browser.footer.settings')}</span>
      </button>
    </div>
  );
}
