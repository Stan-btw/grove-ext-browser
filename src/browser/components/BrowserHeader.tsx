import type { Dispatch, RefObject, SetStateAction } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Fingerprint,
  Globe,
  Home,

  Keyboard,
  Lock,
  Minimize2,
  Moon,
  PanelLeft,
  Plus,
  RotateCw,
  Search,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import {
  extractDomain,
  formatDisplayUrl,
  isNewTabUrl,
  isPreferencesUrl,
  isSecure,
  stepSuggestionIndex,
  type OmnibarSuggestion,
} from '../browserUtils';
import type { ResolvedToolbarAction } from '../hooks/useBrowserExtensionActions';
import { BrowserActionIcon } from './BrowserActionIcon';
import { KeychainPopover } from './KeychainPopover';
import { MacTrafficLights } from './MacTrafficLights';
import { OmnibarSuggestions } from './OmnibarSuggestions';

const BUTTON_CLASS =
  'flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer';

export interface BrowserHeaderProps {
  isNarrow: boolean;
  isVeryNarrow: boolean;
  overlayMode: boolean;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  isCompactMode: boolean;
  onToggleCompactMode: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  currentUrl: string;
  inputRef: RefObject<HTMLInputElement | null>;
  inputValue: string;
  setInputValue: Dispatch<SetStateAction<string>>;
  inputFocused: boolean;
  setInputFocused: Dispatch<SetStateAction<boolean>>;
  suggestions: OmnibarSuggestion[];
  setSuggestions: Dispatch<SetStateAction<OmnibarSuggestion[]>>;
  activeSuggestion: number;
  setActiveSuggestion: Dispatch<SetStateAction<number>>;
  onSelectSuggestion: (s: OmnibarSuggestion) => void;
  onNavigate: (raw: string) => void;
  adblockEnabled: boolean;
  shieldMenuOpen: boolean;
  setShieldMenuOpen: Dispatch<SetStateAction<boolean>>;
  keychainMenuOpen?: boolean;
  setKeychainMenuOpen?: Dispatch<SetStateAction<boolean>>;
  onShowHud?: (msg: string) => void;
  onToggleAdblock: () => void;
  onOpenPreferences: () => void;
  isCurrentBookmarked: boolean;
  onToggleBookmark: () => void;
  toolbarActions?: ResolvedToolbarAction[];
  isForceDark: boolean;
  onToggleForceDark: () => void;
  onOpenExternal: () => void;
  onNewTab: () => void;
  shortcutsModalOpen: boolean;
  onOpenShortcuts: () => void;
  findInPageOpen: boolean;
  findInputRef: RefObject<HTMLInputElement | null>;
  findQuery: string;
  setFindQuery: Dispatch<SetStateAction<string>>;
  onExecuteFind: (forward: boolean) => void;
  onCloseFind: () => void;
  showProgress: boolean;
  progress: number;
  hideTrafficLights?: boolean;
}

export function BrowserHeader(props: BrowserHeaderProps) {
  const {
    isNarrow,
    isVeryNarrow,
    overlayMode,
    sidebarOpen,
    onToggleSidebar,
    isCompactMode,
    onToggleCompactMode,
    canGoBack,
    canGoForward,
    isLoading,
    onBack,
    onForward,
    onReload,
    currentUrl,
    inputRef,
    inputValue,
    setInputValue,
    inputFocused,
    setInputFocused,
    suggestions,
    setSuggestions,
    activeSuggestion,
    setActiveSuggestion,
    onSelectSuggestion,
    onNavigate,
    adblockEnabled,
    shieldMenuOpen,
    setShieldMenuOpen,
    keychainMenuOpen = false,
    setKeychainMenuOpen,
    onShowHud,
    onToggleAdblock,
    onOpenPreferences,
    isCurrentBookmarked,
    onToggleBookmark,
    toolbarActions,
    isForceDark,
    onToggleForceDark,
    onOpenExternal,
    onNewTab,
    shortcutsModalOpen,
    onOpenShortcuts,
    findInPageOpen,
    findInputRef,
    findQuery,
    setFindQuery,
    onExecuteFind,
    onCloseFind,
    showProgress,
    progress,
    hideTrafficLights,
  } = props;

  return (
    <>
      <header
        data-tauri-drag-region
        className={`relative flex h-11 items-center justify-between shrink-0 z-30 ${isVeryNarrow ? 'px-1.5' : 'px-2'
          } ${overlayMode ? 'bg-[rgba(244,244,247,0.34)] dark:bg-[rgba(15,15,18,0.58)]' : 'bg-transparent'}`}
      >
        <div
          className={`flex items-center min-w-0 ${isNarrow ? 'gap-0.5' : 'gap-1'}`}
          data-tauri-drag-region
        >
          {!hideTrafficLights && (
            <>
              <MacTrafficLights />
              {!isVeryNarrow && <div className="h-3.5 w-px bg-border/60 mx-1 shrink-0" />}
            </>
          )}

          <button
            type="button"
            className={`${BUTTON_CLASS} ${sidebarOpen ? 'bg-muted text-foreground' : ''}`}
            onClick={onToggleSidebar}
            title="Afficher/masquer barre latérale (⌘B)"
          >
            <PanelLeft size={14} />
          </button>

          {!isVeryNarrow && (
            <button
              type="button"
              className={`${BUTTON_CLASS} ${isCompactMode ? 'bg-primary/20 text-primary-text' : ''}`}
              onClick={onToggleCompactMode}
              title="Mode compact Zen (tout dans la barre latérale) (⌘⌥C)"
            >
              <Minimize2 size={14} />
            </button>
          )}

          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={!canGoBack}
            onClick={onBack}
            title="Back (⌘[)"
          >
            <ArrowLeft size={14} />
          </button>

          {!isVeryNarrow && (
            <button
              type="button"
              className={BUTTON_CLASS}
              disabled={!canGoForward}
              onClick={onForward}
              title="Forward (⌘])"
            >
              <ArrowRight size={14} />
            </button>
          )}

          <button
            type="button"
            className={BUTTON_CLASS}
            onClick={onReload}
            title={isLoading ? 'Stop' : 'Reload (⌘R)'}
          >
            {isLoading ? <X size={14} /> : <RotateCw size={14} />}
          </button>
        </div>

        <div
          data-no-drag="true"
          onPointerDown={(e) => e.stopPropagation()}
          className={`relative flex flex-1 min-w-0 max-w-xl items-center rounded-lg border border-border/60 bg-muted/40 py-1 text-xs transition-all hover:bg-muted/60 focus-within:bg-card focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20 shadow-xs ${isVeryNarrow ? 'mx-1 px-2' : isNarrow ? 'mx-2 px-2' : 'mx-3 px-2.5'
            }`}
        >
          <span className="flex items-center text-muted-foreground mr-1.5 shrink-0">
            {inputFocused ? (
              <Search size={13} />
            ) : isNewTabUrl(currentUrl) ? (
              <Home size={13} className="text-muted-foreground" />
            ) : isPreferencesUrl(currentUrl) ? (
              <Settings size={13} className="text-primary-text" />
            ) : isSecure(currentUrl) ? (
              <Lock size={12} className="text-emerald-500/90" />
            ) : (
              <Globe size={13} />
            )}
          </span>

          <input
            ref={inputRef}
            type="text"
            value={inputFocused ? inputValue : currentUrl ? formatDisplayUrl(currentUrl) : ''}
            onChange={(e) => setInputValue(e.target.value)}
            onFocus={() => {
              setInputFocused(true);
              setInputValue(currentUrl);
              setActiveSuggestion(-1);
              setTimeout(() => inputRef.current?.select(), 0);
            }}
            onBlur={() => setInputFocused(false)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                if (suggestions.length === 0) return;
                e.preventDefault();
                setActiveSuggestion((prev) =>
                  stepSuggestionIndex(prev, e.key === 'ArrowDown' ? 1 : -1, suggestions.length)
                );
                return;
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                const picked = suggestions[activeSuggestion];
                setSuggestions([]);
                onNavigate(picked ? picked.url : inputValue);
                inputRef.current?.blur();
                return;
              }
              if (e.key === 'Escape') {
                if (suggestions.length > 0) {
                  setSuggestions([]);
                  return;
                }
                setInputValue(currentUrl);
                inputRef.current?.blur();
              }
            }}
            className="h-5 flex-1 bg-transparent text-[12px] font-mono tracking-tight text-foreground outline-none placeholder:text-muted-foreground/60 select-text min-w-0"
            placeholder="Search or enter URL"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
          />

          <div className="flex items-center gap-0.5 shrink-0 ml-1.5 text-muted-foreground">
            {!isPreferencesUrl(currentUrl) && (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShieldMenuOpen((prev) => !prev);
                    }}
                    title={
                      adblockEnabled
                        ? 'Bouclier Grove actif (bloqueur de pub & traceurs)'
                        : 'Bouclier Grove inactif'
                    }
                    className={`flex size-5.5 items-center justify-center rounded hover:bg-muted transition-colors cursor-pointer ${adblockEnabled
                      ? 'text-emerald-500 hover:text-emerald-400 bg-emerald-500/10'
                      : 'text-muted-foreground/60 hover:text-foreground'
                      }`}
                  >
                    <Shield size={12} className={adblockEnabled ? 'fill-emerald-500/20' : ''} />
                  </button>

                  {shieldMenuOpen && (
                    <div
                      className="absolute top-full right-0 mt-1.5 w-64 rounded-xl border border-border/80 bg-popover/95 backdrop-blur-xl p-3 shadow-2xl z-50 animate-in fade-in-0 zoom-in-95 duration-150 text-foreground"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/60">
                        <div className="flex items-center gap-1.5">
                          <Shield
                            size={14}
                            className={adblockEnabled ? 'text-emerald-500' : 'text-muted-foreground'}
                          />
                          <span className="text-xs font-semibold">Bouclier Grove</span>
                        </div>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${adblockEnabled
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-muted text-muted-foreground'
                            }`}
                        >
                          {adblockEnabled ? 'Actif' : 'Inactif'}
                        </span>
                      </div>

                      <p className="text-[11px] text-muted-foreground mb-3 leading-snug">
                        Protection native WebKit et masquage cosmétique sans surcoût mémoire RAM.
                      </p>

                      <div className="flex items-center justify-between py-1.5 px-2 rounded-lg bg-muted/60 text-xs mb-2.5">
                        <span className="text-muted-foreground text-[11px]">Protection :</span>
                        <button
                          type="button"
                          onClick={onToggleAdblock}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer ${adblockEnabled
                            ? 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-xs'
                            : 'bg-muted-foreground/20 text-foreground hover:bg-muted-foreground/30'
                            }`}
                        >
                          {adblockEnabled ? 'Désactiver' : 'Activer'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-muted-foreground/70 pt-1.5 border-t border-border/40">
                        <span>Filtres déclaratifs</span>
                        <button
                          type="button"
                          onClick={() => {
                            setShieldMenuOpen(false);
                            onOpenPreferences();
                          }}
                          className="text-primary-text hover:underline cursor-pointer font-medium"
                        >
                          Réglages ⚙️
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <OmnibarSuggestions
                  suggestions={suggestions}
                  activeIndex={activeSuggestion}
                  onHover={setActiveSuggestion}
                  onSelect={onSelectSuggestion}
                  onPointerDown={(e) => e.preventDefault()}
                />

                <button
                  type="button"
                  onClick={onToggleBookmark}
                  title={isCurrentBookmarked ? 'Remove bookmark' : 'Bookmark this page (⌘D)'}
                  className={`flex size-5.5 items-center justify-center rounded hover:bg-muted transition-colors cursor-pointer ${isCurrentBookmarked
                    ? 'text-amber-400 hover:text-amber-300'
                    : 'hover:text-foreground'
                    }`}
                >
                  <Bookmark size={12} className={isCurrentBookmarked ? 'fill-current' : ''} />
                </button>

                {setKeychainMenuOpen && /^https?:\/\//i.test(currentUrl) && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShieldMenuOpen(false);
                        setKeychainMenuOpen((prev) => !prev);
                      }}
                      title="Mots de passe (Touch ID)"
                      className={`flex size-5.5 items-center justify-center rounded transition-colors cursor-pointer ${keychainMenuOpen
                        ? 'bg-foreground/15 text-foreground'
                        : 'hover:bg-muted hover:text-foreground'
                        }`}
                    >
                      <Fingerprint size={12} />
                    </button>
                    {keychainMenuOpen && (
                      <KeychainPopover
                        host={extractDomain(currentUrl)}
                        onClose={() => setKeychainMenuOpen(false)}
                        onOpenPreferences={onOpenPreferences}
                        onShowHud={onShowHud}
                      />
                    )}
                  </div>
                )}

                {toolbarActions?.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    onClick={action.onClick}
                    title={action.label}
                    className={`flex size-5.5 items-center justify-center rounded transition-colors cursor-pointer ${action.active
                      ? 'bg-foreground/12 text-foreground hover:bg-foreground/20'
                      : 'hover:bg-muted hover:text-foreground'
                      }`}
                  >
                    <BrowserActionIcon icon={action.icon} size={12} />
                  </button>
                ))}

                {!isVeryNarrow && (
                  <button
                    type="button"
                    onClick={onToggleForceDark}
                    title={isForceDark ? 'Disable forced dark mode' : 'Force dark mode (⌥⌘D)'}
                    className={`flex size-5.5 items-center justify-center rounded hover:bg-muted transition-colors cursor-pointer ${isForceDark ? 'text-indigo-400 bg-indigo-500/15' : 'hover:text-foreground'
                      }`}
                  >
                    <Moon size={12} className={isForceDark ? 'fill-current' : ''} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0" data-tauri-drag-region>
          <button type="button" className={BUTTON_CLASS} onClick={onNewTab} title="New Tab (⌘T)">
            <Plus size={15} />
          </button>

          {!isVeryNarrow && (
            <button
              type="button"
              className={`${BUTTON_CLASS} ${isPreferencesUrl(currentUrl)
                ? 'bg-primary/20 text-primary-text border border-primary/40 shadow-xs'
                : ''
                }`}
              onClick={onOpenPreferences}
              title="Paramètres (about:preferences) (⌘,)"
            >
              <Settings size={14} />
            </button>
          )}
        </div>

        {findInPageOpen && (
          <div
            data-no-drag="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute right-2 top-1/2 z-40 flex -translate-y-1/2 items-center gap-1.5 rounded-xl border border-border/80 bg-card/95 px-2.5 py-1.5 shadow-2xl backdrop-blur-md text-foreground animate-in fade-in-0 zoom-in-95 duration-150"
          >
            <Search size={13} className="text-muted-foreground shrink-0" />
            <input
              ref={findInputRef}
              type="text"
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                if (e.target.value) {
                  const script = `window.find(${JSON.stringify(e.target.value)}, false, false, true, false, true, false);`;
                  window.grove.browser?.evalActive?.(script).catch(() => { });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onExecuteFind(!e.shiftKey);
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  onCloseFind();
                }
              }}
              placeholder="Rechercher dans la page..."
              className="h-6 w-44 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/60 select-text"
              autoFocus
            />
            <button
              type="button"
              onClick={() => onExecuteFind(false)}
              title="Occurrence précédente (Maj+Entrée)"
              className="flex size-6 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ChevronUp size={13} />
            </button>
            <button
              type="button"
              onClick={() => onExecuteFind(true)}
              title="Occurrence suivante (Entrée)"
              className="flex size-6 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ChevronDown size={13} />
            </button>
            <div className="h-3 w-px bg-border/60 mx-0.5 shrink-0" />
            <button
              type="button"
              onClick={onCloseFind}
              title="Fermer la recherche (Échap)"
              className="flex size-6 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </header>

      {showProgress && (
        <div
          className="relative h-[2.5px] w-full overflow-hidden shrink-0 pointer-events-none"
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
              boxShadow: '0 0 10px var(--accent)',
              width: `${progress}%`,
            }}
          />
        </div>
      )}
    </>
  );
}
