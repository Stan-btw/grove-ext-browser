import React, { useState, useEffect, useCallback } from 'react';
import {
  Globe,
  Shield,
  Search,
  Check,
  Trash2,
  ExternalLink,
  Command,
  Sliders,
  Layout,
  Moon,
  Bookmark,
  RefreshCw,
  User,
  KeyRound,
} from 'lucide-react';
import { Button } from '@grove/ui';
import { Input } from '@grove/ui';
import { Label } from '../../ui/label';
import { Switch } from '@grove/ui';
import type { GroveSettings } from '../../types';
import {
  SEARCH_ENGINES,
  type SearchEngineId,
} from '../browserUtils';
import {
  BROWSER_SHORTCUTS,
  SHORTCUT_CATEGORIES,
  type ShortcutCategory,
} from '../browserShortcuts';
import { BrowserProfileSection } from './BrowserProfileSection';
import { BrowserPasswordsSection } from './BrowserPasswordsSection';

interface BrowserPreferencesViewProps {
  onNavigate?: (url: string) => void;
}

type NavSection = 'profile' | 'passwords' | 'general' | 'privacy' | 'appearance' | 'shortcuts';

export function BrowserPreferencesView({ onNavigate }: BrowserPreferencesViewProps) {
  const [section, setSection] = useState<NavSection>('general');
  const [settings, setSettings] = useState<GroveSettings | null>(null);
  const [customSearchUrl, setCustomSearchUrl] = useState('');
  const [homepageUrl, setHomepageUrl] = useState('');
  const [historyCount, setHistoryCount] = useState<number | null>(null);
  const [bookmarksCount, setBookmarksCount] = useState<number | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [historyCleared, setHistoryCleared] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const s = await window.grove.settings.get();
      setSettings(s);
      setCustomSearchUrl(s.browserCustomSearchUrl || '');
      setHomepageUrl(s.browserHomepage || 'https://www.google.com');

      const history = await window.grove.browser?.getHistory?.(500);
      setHistoryCount(history ? history.length : 0);

      const bookmarks = await window.grove.browser?.getBookmarks?.();
      setBookmarksCount(bookmarks ? bookmarks.length : 0);
    } catch (err) {
      console.error('[BrowserPreferencesView] failed to load data:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const update = useCallback(
    async (key: keyof GroveSettings, value: unknown) => {
      await window.grove.settings.set(key as string, value);
      const next = await window.grove.settings.get();
      setSettings(next);
    },
    []
  );

  const handleToggleBlockAds = async (enabled: boolean) => {
    await update('browserBlockAds', enabled);
    try {
      await window.grove.browser?.toggleAdblock?.(enabled);
    } catch (err) {
      console.error('[BrowserPreferencesView] failed to update adblock state:', err);
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Voulez-vous vraiment effacer tout votre historique de navigation ?')) {
      return;
    }
    setIsClearing(true);
    try {
      await window.grove.browser?.clearHistory?.();
      setHistoryCount(0);
      setHistoryCleared(true);
      setTimeout(() => setHistoryCleared(false), 2500);
    } catch (err) {
      console.error('[BrowserPreferencesView] failed to clear history:', err);
    } finally {
      setIsClearing(false);
    }
  };

  if (!settings) {
    return (
      <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
        Chargement des préférences…
      </div>
    );
  }

  const currentEngine: SearchEngineId =
    (settings.browserSearchEngine as SearchEngineId) || 'google';


  return (
    <div className="flex h-full w-full overflow-hidden bg-background text-foreground font-sans">
      {/* Left Navigation Sidebar */}
      <aside className="w-56 shrink-0 border-r border-border/70 bg-card/40 backdrop-blur-md p-4 flex flex-col justify-between select-none">
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-2 py-1">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
              <Globe size={16} />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-foreground">Paramètres</h1>
              <p className="text-[10px] text-muted-foreground font-mono">about:preferences</p>
            </div>
          </div>

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setSection('profile')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                section === 'profile'
                  ? 'bg-primary/10 text-primary-text font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              }`}
            >
              <User size={14} />
              Profil & Données
            </button>

            <button
              type="button"
              onClick={() => setSection('passwords')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                section === 'passwords'
                  ? 'bg-primary/10 text-primary-text font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              }`}
            >
              <KeyRound size={14} />
              Mots de passe
            </button>

            <button
              type="button"
              onClick={() => setSection('general')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                section === 'general'
                  ? 'bg-primary/10 text-primary-text font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              }`}
            >
              <Search size={14} />
              Général & Recherche
            </button>

            <button
              type="button"
              onClick={() => setSection('privacy')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                section === 'privacy'
                  ? 'bg-primary/10 text-primary-text font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              }`}
            >
              <Shield size={14} />
              Vie privée & Sécurité
            </button>

            <button
              type="button"
              onClick={() => setSection('appearance')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                section === 'appearance'
                  ? 'bg-primary/10 text-primary-text font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              }`}
            >
              <Layout size={14} />
              Affichage & IA
            </button>

            <button
              type="button"
              onClick={() => setSection('shortcuts')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                section === 'shortcuts'
                  ? 'bg-primary/10 text-primary-text font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              }`}
            >
              <Command size={14} />
              Raccourcis clavier
            </button>
          </nav>
        </div>

        <div className="pt-4 border-t border-border/50 text-[11px] text-muted-foreground">
          <p>Grove Browser</p>
          <p className="text-[10px] text-muted-foreground/60">Moteur WebKit natif</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 overflow-y-auto p-8 max-w-3xl">
        {/* Section: Profile & Data */}
        {section === 'profile' && (
          <BrowserProfileSection
            settings={settings}
            bookmarksCount={bookmarksCount}
            historyCount={historyCount}
            onUpdateSetting={update}
            onRefreshCounts={loadData}
          />
        )}

        {/* Section: Passwords (macOS Keychain) */}
        {section === 'passwords' && <BrowserPasswordsSection />}

        {/* Section: General */}
        {section === 'general' && (
          <div className="space-y-6 animate-in fade-in-0 duration-150">
            <div>
              <h2 className="text-base font-semibold text-foreground">Recherche & Navigation</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Configurez le moteur de recherche par défaut et votre page d'accueil.
              </p>
            </div>

            {/* Search Engine Card */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs">
              <div>
                <Label className="text-xs font-semibold text-foreground">
                  Moteur de recherche par défaut
                </Label>
                <p className="text-[11px] text-muted-foreground mt-0.5 mb-3">
                  Utilisé lorsque vous tapez des mots-clés dans la barre d'adresse.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((engineId) => {
                    const engine = SEARCH_ENGINES[engineId];
                    const isSelected = currentEngine === engineId;
                    return (
                      <button
                        key={engineId}
                        type="button"
                        onClick={() => update('browserSearchEngine', engineId)}
                        className={`flex items-center justify-between rounded-lg border p-3 text-xs text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-primary bg-primary/10 text-primary-text font-semibold shadow-xs ring-1 ring-primary/20'
                            : 'border-border/80 bg-background hover:bg-muted/60 text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <span className="truncate">{engine.name}</span>
                        {isSelected && <Check size={14} className="shrink-0 text-primary-text ml-1" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Search URL */}
              {currentEngine === 'custom' && (
                <div className="rounded-lg border border-border/80 bg-muted/20 p-3.5 space-y-2">
                  <Label className="text-xs font-semibold text-foreground">
                    Modèle d'URL de recherche personnalisé
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Utilisez le joker <code className="rounded bg-muted px-1 py-0.5 font-mono text-primary-text font-bold">%s</code> pour insérer la requête recherchée.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      type="url"
                      value={customSearchUrl}
                      onChange={(e) => setCustomSearchUrl(e.target.value)}
                      onBlur={() => update('browserCustomSearchUrl', customSearchUrl.trim())}
                      placeholder="https://example.com/search?q=%s"
                      className="h-8 text-xs font-mono"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => update('browserCustomSearchUrl', customSearchUrl.trim())}
                      className="h-8 shrink-0 text-xs"
                    >
                      Enregistrer
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Homepage Card */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-3 shadow-xs">
              <div>
                <Label className="text-xs font-semibold text-foreground">
                  Page d'accueil
                </Label>
                <p className="text-[11px] text-muted-foreground mt-0.5 mb-2">
                  Chargée par le bouton Accueil (⌘⇧H). Pour ⌘T, voir la page au nouvel onglet ci-dessous.
                </p>
              </div>

              <div className="flex gap-2">
                <Input
                  type="url"
                  value={homepageUrl}
                  onChange={(e) => setHomepageUrl(e.target.value)}
                  onBlur={() => {
                    const trimmed = homepageUrl.trim() || 'https://www.google.com';
                    update('browserHomepage', trimmed);
                    setHomepageUrl(trimmed);
                  }}
                  placeholder="https://www.google.com"
                  className="h-8 text-xs font-mono"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const trimmed = homepageUrl.trim() || 'https://www.google.com';
                    update('browserHomepage', trimmed);
                    setHomepageUrl(trimmed);
                  }}
                  className="h-8 shrink-0 text-xs"
                >
                  Enregistrer
                </Button>
              </div>

              <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
                <span className="text-[11px]">Raccourcis :</span>
                <button
                  type="button"
                  onClick={() => {
                    setHomepageUrl('https://www.google.com');
                    update('browserHomepage', 'https://www.google.com');
                  }}
                  className="text-[11px] text-primary-text hover:underline cursor-pointer font-medium"
                >
                  Google
                </button>
                <span className="opacity-40">•</span>
                <button
                  type="button"
                  onClick={() => {
                    setHomepageUrl('https://duckduckgo.com');
                    update('browserHomepage', 'https://duckduckgo.com');
                  }}
                  className="text-[11px] text-primary-text hover:underline cursor-pointer font-medium"
                >
                  DuckDuckGo
                </button>
                <span className="opacity-40">•</span>
                <button
                  type="button"
                  onClick={() => {
                    setHomepageUrl('about:blank');
                    update('browserHomepage', 'about:blank');
                  }}
                  className="text-[11px] text-primary-text hover:underline cursor-pointer font-medium"
                >
                  Page vierge (about:blank)
                </button>
              </div>
            </div>

            {/* New tab page */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-3 shadow-xs">
              <div>
                <Label className="text-xs font-semibold text-foreground">
                  Page au nouvel onglet
                </Label>
                <p className="text-[11px] text-muted-foreground mt-0.5 mb-2">
                  Ce que ⌘T ouvre. Le Homehub garde l'historique récent, les téléchargements et les favoris à portée de main.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'home', label: 'Homehub', hint: 'about:newtab' },
                    { id: 'blank', label: 'Page vierge', hint: 'about:blank' },
                    { id: 'homepage', label: "Page d'accueil", hint: 'URL ci-dessus' },
                  ] as const
                ).map((option) => {
                  const active = (settings.browserNewTabPage ?? 'home') === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => update('browserNewTabPage', option.id)}
                      className={`flex flex-col items-start gap-0.5 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-primary/50 bg-primary/10 text-foreground'
                          : 'border-border/70 bg-muted/20 text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                      }`}
                    >
                      <span className="text-[11px] font-medium">{option.label}</span>
                      <span className="font-mono text-[9px] opacity-70">{option.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Session Restore Card */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-xs font-semibold text-foreground">
                    Restaurer la session précédente
                  </Label>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Rouvre automatiquement vos onglets actifs lors du lancement du navigateur Grove.
                  </p>
                </div>
                <Switch
                  checked={settings.browserRestoreSession !== false}
                  onCheckedChange={(checked) => update('browserRestoreSession', checked)}
                />
              </div>
            </div>

            {/* Trackpad Gestures Card */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs">
              <div>
                <Label className="text-xs font-semibold text-foreground">
                  Gestes du Trackpad (macOS)
                </Label>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Interagissez intuitivement avec le trackpad pour naviguer et explorer vos pages web.
                </p>
              </div>

              {/* Swipe Navigation */}
              <div className="flex items-center justify-between pt-1">
                <div className="pr-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-foreground">
                      Navigation au balayage (Swipe à 2 doigts)
                    </span>
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary-text">
                      Recommandé
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Glissez à deux doigts vers la gauche ou la droite pour reculer ou avancer dans l'historique avec l'animation fluide native.
                  </p>
                </div>
                <Switch
                  checked={settings.browserSwipeGestures !== false}
                  onCheckedChange={async (checked) => {
                    await update('browserSwipeGestures', checked);
                    try {
                      await window.grove.browser?.setSwipeGestures?.(
                        checked,
                        settings.browserPinchZoom !== false
                      );
                    } catch (err) {
                      console.error('[BrowserPreferencesView] failed to update swipe gestures:', err);
                    }
                  }}
                />
              </div>

              {/* Pinch to Zoom */}
              <div className="flex items-center justify-between border-t border-border/50 pt-3">
                <div className="pr-4">
                  <span className="text-xs font-medium text-foreground">
                    Zoom par pincement (Pinch-to-zoom)
                  </span>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Pincez ou écartez deux doigts sur le trackpad pour agrandir ou réduire la vue de la page web.
                  </p>
                </div>
                <Switch
                  checked={settings.browserPinchZoom !== false}
                  onCheckedChange={async (checked) => {
                    await update('browserPinchZoom', checked);
                    try {
                      await window.grove.browser?.setSwipeGestures?.(
                        settings.browserSwipeGestures !== false,
                        checked
                      );
                    } catch (err) {
                      console.error('[BrowserPreferencesView] failed to update pinch zoom:', err);
                    }
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Section: Privacy & Security */}
        {section === 'privacy' && (
          <div className="space-y-6 animate-in fade-in-0 duration-150">
            <div>
              <h2 className="text-base font-semibold text-foreground">Vie privée & Sécurité</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Contrôlez le blocage des traqueurs et vos données de navigation locales.
              </p>
            </div>

            {/* Ad Blocking */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5 pr-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Shield size={16} className="text-emerald-500" />
                    Bloqueur de publicités et traceurs
                  </div>
                  <p className="text-xs text-muted-foreground/80 leading-relaxed">
                    Bloque les traceurs publicitaires et analytiques avant leur chargement grâce au moteur de règles natif WebKit.
                  </p>
                </div>
                <Switch
                  checked={settings.browserBlockAds ?? true}
                  onCheckedChange={handleToggleBlockAds}
                />
              </div>
            </div>

            {/* Local Data Stats & Clear History */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs">
              <div>
                <Label className="text-xs font-semibold text-foreground">
                  Données de navigation locales
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Toutes vos données sont enregistrées localement dans votre base SQLite et ne quittent jamais votre machine.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                  <div className="text-[11px] text-muted-foreground">Historique enregistré</div>
                  <div className="text-base font-semibold text-foreground font-mono mt-0.5">
                    {historyCount === null ? '...' : `${historyCount} visites`}
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                  <div className="text-[11px] text-muted-foreground">Favoris enregistrés</div>
                  <div className="text-base font-semibold text-foreground font-mono mt-0.5">
                    {bookmarksCount === null ? '...' : `${bookmarksCount} favoris`}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border/60">
                <div className="text-xs text-muted-foreground">
                  Effacer l'ensemble de l'historique de recherche et des visites.
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={isClearing || historyCount === 0}
                  onClick={handleClearHistory}
                  className="h-8 text-xs gap-1.5"
                >
                  {historyCleared ? (
                    <>
                      <Check size={13} />
                      Historique effacé !
                    </>
                  ) : (
                    <>
                      <Trash2 size={13} />
                      Vider l'historique
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Section: Appearance & IA */}
        {section === 'appearance' && (
          <div className="space-y-6 animate-in fade-in-0 duration-150">
            <div>
              <h2 className="text-base font-semibold text-foreground">Affichage & Intelligence Artificielle</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Personnalisez le rendu visuel et le comportement par défaut de l'interface.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs">
              {/* Force Dark Mode */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5 pr-4">
                  <div className="text-sm font-semibold text-foreground">
                    Mode sombre forcé par défaut
                  </div>
                  <p className="text-xs text-muted-foreground/80 leading-relaxed">
                    Applique automatiquement une inversion sombre intelligente aux sites web qui n'ont pas de thème sombre.
                  </p>
                </div>
                <Switch
                  checked={settings.browserDefaultForceDark ?? false}
                  onCheckedChange={(val) => update('browserDefaultForceDark', val)}
                />
              </div>

              {/* Default Sidebar */}
              <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                <div className="space-y-0.5 pr-4">
                  <div className="text-sm font-semibold text-foreground">
                    Barre d'onglets ouverte au démarrage
                  </div>
                  <p className="text-xs text-muted-foreground/80 leading-relaxed">
                    Garde le volet latéral des onglets et favoris affiché à l'ouverture du navigateur.
                  </p>
                </div>
                <Switch
                  checked={settings.browserSidebarOpen ?? true}
                  onCheckedChange={(val) => update('browserSidebarOpen', val)}
                />
              </div>

              {/* Compact Mode Zen */}
              <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                <div className="space-y-0.5 pr-4">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Layout size={15} className="text-primary-text" />
                    Mode compact Zen
                  </div>
                  <p className="text-xs text-muted-foreground/80 leading-relaxed">
                    Masque la barre supérieure et intègre l'adresse, les contrôles et les onglets dans la barre latérale pour maximiser la hauteur d'affichage.
                  </p>
                </div>
                <Switch
                  checked={localStorage.getItem('grove_browser_compact_mode') === 'true'}
                  onCheckedChange={(val) => {
                    localStorage.setItem('grove_browser_compact_mode', String(val));
                    window.dispatchEvent(new CustomEvent('grove_browser_compact_changed', { detail: val }));
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Section: Shortcuts */}
        {section === 'shortcuts' && (
          <div className="space-y-6 animate-in fade-in-0 duration-150">
            <div>
              <h2 className="text-base font-semibold text-foreground">Raccourcis clavier</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Raccourcis complets inspirés de Zen Browser pour une productivité maximale.
              </p>
            </div>

            <div className="space-y-6">
              {(Object.keys(SHORTCUT_CATEGORIES) as ShortcutCategory[]).map((cat) => {
                const list = BROWSER_SHORTCUTS.filter((s) => s.category === cat);
                if (list.length === 0) return null;
                const info = SHORTCUT_CATEGORIES[cat];

                return (
                  <div key={cat} className="space-y-2">
                    <div>
                      <h3 className="text-xs font-semibold text-foreground tracking-wide uppercase">
                        {info.label}
                      </h3>
                      <p className="text-[11px] text-muted-foreground">{info.description}</p>
                    </div>

                    <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs divide-y divide-border/60">
                      {list.map((sc) => (
                        <div
                          key={sc.id}
                          className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/30 transition-colors"
                        >
                          <span className="text-xs text-foreground font-medium">{sc.title}</span>
                          <kbd className="rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground font-semibold">
                            {sc.displayKey}
                          </kbd>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
