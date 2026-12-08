import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Globe,
  Lock,
  PanelLeft,
  Pin,
  RotateCw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { isPreferencesUrl, isSecure } from '../browserUtils';
import type { ResolvedToolbarAction } from '../hooks/useBrowserExtensionActions';
import { BrowserActionIcon } from './BrowserActionIcon';
import { MacTrafficLights } from './MacTrafficLights';

export interface TabBarCompactHeaderProps {
  compactNarrow: boolean;
  compactPinned: boolean;
  onToggleCompactPin?: () => void;
  onToggleCompactMode?: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
  onGoBack?: () => void;
  onGoForward?: () => void;
  onReload?: () => void;
  currentUrl: string;
  urlInput: string;
  setUrlInput: (v: string) => void;
  setInputFocused: (v: boolean) => void;
  omniInputRef: React.RefObject<HTMLInputElement | null>;
  onOmnibarSubmit: (e: React.FormEvent) => void;
  copied: boolean;
  onCopyUrl: (e: React.MouseEvent) => void;
  toolbarActions?: ResolvedToolbarAction[];
  showProgress: boolean;
  progress: number;
  findInPageOpen: boolean;
  findQuery: string;
  findInPageInputRef: React.RefObject<HTMLInputElement | null>;
  onFindQueryChange?: (q: string) => void;
  onFindNext?: () => void;
  onFindPrev?: () => void;
  onCloseFind?: () => void;
  hideTrafficLights?: boolean;
}

export function TabBarCompactHeader(props: TabBarCompactHeaderProps) {
  const {
    compactNarrow,
    compactPinned,
    onToggleCompactPin,
    onToggleCompactMode,
    canGoBack,
    canGoForward,
    isLoading,
    onGoBack,
    onGoForward,
    onReload,
    currentUrl,
    urlInput,
    setUrlInput,
    setInputFocused,
    omniInputRef,
    onOmnibarSubmit,
    copied,
    onCopyUrl,
    toolbarActions,
    showProgress,
    progress,
    findInPageOpen,
    findQuery,
    findInPageInputRef,
    onFindQueryChange,
    onFindNext,
    onFindPrev,
    onCloseFind,
    hideTrafficLights,
  } = props;

  return (
    <div className="shrink-0 border-b border-border/50">
      <div
        data-tauri-drag-region="true"
        className={`flex h-11 items-center justify-between pt-1 select-none ${
          compactNarrow ? 'px-2' : 'px-3'
        }`}
      >
        {!hideTrafficLights ? <MacTrafficLights className="pl-0.5" /> : <div />}

        <div className="flex items-center gap-0.5" data-tauri-drag-region>
          {onToggleCompactPin && (
            <button
              type="button"
              onClick={onToggleCompactPin}
              title={
                compactPinned
                  ? 'Détacher (masquage automatique au survol)'
                  : 'Épingler la barre latérale'
              }
              className={`flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors ${
                compactPinned
                  ? 'text-primary-text bg-primary/15 hover:bg-primary/25'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <Pin size={12} className={compactPinned ? 'fill-current' : ''} />
            </button>
          )}

          {onToggleCompactMode && (
            <button
              type="button"
              onClick={onToggleCompactMode}
              title="Quitter le mode compact Zen (⌘⌥C)"
              className="flex size-6 cursor-pointer items-center justify-center rounded-md text-primary-text bg-primary/10 transition-colors hover:bg-primary/20"
            >
              <PanelLeft size={13} />
            </button>
          )}

          {onGoBack && (
            <button
              type="button"
              onClick={onGoBack}
              disabled={!canGoBack}
              title="Page précédente (⌘[)"
              className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none"
            >
              <ArrowLeft size={13} />
            </button>
          )}

          {!compactNarrow && canGoForward && onGoForward && (
            <button
              type="button"
              onClick={onGoForward}
              title="Page suivante (⌘])"
              className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowRight size={13} />
            </button>
          )}

          {onReload && (
            <button
              type="button"
              onClick={onReload}
              title="Recharger la page (⌘R)"
              className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <RotateCw size={13} className={isLoading ? 'animate-spin text-primary-text' : ''} />
            </button>
          )}
        </div>
      </div>

      <div className="px-2.5 pb-2.5 pt-1" data-no-drag="true">
        <form
          onSubmit={onOmnibarSubmit}
          className="group/omni relative flex items-center w-full rounded-xl bg-muted/60 border border-border/70 hover:border-border px-2.5 py-1.5 transition-all focus-within:ring-1 focus-within:ring-primary/50 focus-within:border-primary/60 focus-within:bg-card shadow-xs"
        >
          <div className="mr-1.5 shrink-0 text-muted-foreground">
            {isSecure(urlInput) ? (
              <Lock size={11} className="text-emerald-500" />
            ) : isPreferencesUrl(urlInput) ? (
              <Settings size={11} className="text-primary-text" />
            ) : (
              <Globe size={11} />
            )}
          </div>
          <input
            ref={omniInputRef}
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onFocus={() => setInputFocused(true)}
            onBlur={() => {
              setInputFocused(false);
              setUrlInput(currentUrl);
            }}
            placeholder="Rechercher ou entrer une URL..."
            className="flex-1 min-w-0 bg-transparent text-[11px] text-foreground outline-none placeholder:text-muted-foreground/60 select-text font-normal"
          />
          {currentUrl && (
            <button
              type="button"
              onClick={onCopyUrl}
              title="Copier l'adresse"
              className="ml-1 flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground transition-colors"
            >
              {copied ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
            </button>
          )}
          {currentUrl &&
            toolbarActions?.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={action.onClick}
                title={action.label}
                className={`ml-0.5 flex size-4.5 shrink-0 items-center justify-center rounded transition-colors cursor-pointer ${
                  action.active
                    ? 'bg-foreground/12 text-foreground hover:bg-foreground/20'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <BrowserActionIcon icon={action.icon} size={11} />
              </button>
            ))}
        </form>

        {showProgress && (
          <div
            className="relative mt-1 h-[2px] w-full overflow-hidden rounded-full pointer-events-none"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--accent) 15%, transparent)',
              opacity: progress === 100 ? 0 : 1,
              transition: 'opacity 300ms ease 150ms',
            }}
          >
            <div
              className="h-full transition-all duration-300 ease-out"
              style={{
                backgroundColor: 'var(--accent)',
                width: `${progress}%`,
              }}
            />
          </div>
        )}

        {findInPageOpen && (
          <div className="mt-1.5 flex items-center gap-1 rounded-xl border border-primary/50 bg-background/95 px-2 py-1 shadow-md text-foreground animate-in fade-in-0 duration-150">
            <Search size={12} className="text-primary-text shrink-0" />
            <input
              ref={findInPageInputRef}
              type="text"
              value={findQuery}
              onChange={(e) => onFindQueryChange?.(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onFindNext?.();
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  onCloseFind?.();
                }
              }}
              placeholder="Rechercher..."
              className="h-5 flex-1 min-w-0 bg-transparent text-[11px] text-foreground outline-none placeholder:text-muted-foreground/60 select-text"
              autoFocus
            />
            <button
              type="button"
              onClick={onFindPrev}
              title="Précédent (Maj+Entrée)"
              className="flex size-5 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <ChevronUp size={11} />
            </button>
            <button
              type="button"
              onClick={onFindNext}
              title="Suivant (Entrée)"
              className="flex size-5 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <ChevronDown size={11} />
            </button>
            <button
              type="button"
              onClick={onCloseFind}
              title="Fermer"
              className="flex size-5 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X size={11} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
