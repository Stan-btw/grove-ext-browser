export type ShortcutCategory =
  | 'tabs'
  | 'navigation'
  | 'search'
  | 'view'
  | 'page'
  | 'tools';

export interface ShortcutKeyCombination {
  key: string;
  code?: string;
  meta?: boolean;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export interface BrowserShortcut {
  id: string;
  title: string;
  category: ShortcutCategory;
  displayKey: string;
  primaryKey: ShortcutKeyCombination;
  aliases?: ShortcutKeyCombination[];
  description?: string;
  allowInInput?: boolean;
}

export const SHORTCUT_CATEGORIES: Record<
  ShortcutCategory,
  { label: string; description: string }
> = {
  tabs: {
    label: 'Onglets & Fenêtres',
    description: 'Gestion des onglets et fenêtres de navigation',
  },
  navigation: {
    label: 'Navigation',
    description: 'Historique, rechargement et déplacement',
  },
  search: {
    label: 'Recherche & Trouver',
    description: "Recherche sur le web et dans la page",
  },
  view: {
    label: 'Affichage & Zoom',
    description: 'Barre latérale, zoom et mode sombre forcé',
  },
  page: {
    label: 'Opérations de Page',
    description: 'Copie d’URL, presse-papier Markdown et impression',
  },
  tools: {
    label: 'Favoris, IA & Réglages',
    description: 'Compagnon IA, favoris et paramètres',
  },
};

export const BROWSER_SHORTCUTS: BrowserShortcut[] = [
  // ── Tabs & Windows ──
  {
    id: 'new_tab',
    title: 'Nouvel onglet',
    category: 'tabs',
    displayKey: '⌘T',
    primaryKey: { key: 't', code: 'KeyT', meta: true },
    aliases: [{ key: 't', code: 'KeyT', ctrl: true }],
  },
  {
    id: 'close_tab',
    title: "Fermer l'onglet actif",
    category: 'tabs',
    displayKey: '⌘W',
    primaryKey: { key: 'w', code: 'KeyW', meta: true },
    aliases: [{ key: 'w', code: 'KeyW', ctrl: true }],
  },
  {
    id: 'restore_tab',
    title: 'Rouvrir le dernier onglet fermé',
    category: 'tabs',
    displayKey: '⌘⇧T',
    primaryKey: { key: 't', code: 'KeyT', meta: true, shift: true },
    aliases: [{ key: 't', code: 'KeyT', ctrl: true, shift: true }],
  },
  {
    id: 'duplicate_tab',
    title: "Dupliquer l'onglet",
    category: 'tabs',
    displayKey: '⌘⇧D',
    primaryKey: { key: 'd', code: 'KeyD', meta: true, shift: true },
    aliases: [{ key: 'd', code: 'KeyD', ctrl: true, shift: true }],
  },
  {
    id: 'pin_tab',
    title: "Épingler / désépingler l'onglet",
    category: 'tabs',
    displayKey: '⌘⌥P',
    primaryKey: { key: 'p', code: 'KeyP', meta: true, alt: true },
    aliases: [{ key: 'p', code: 'KeyP', ctrl: true, alt: true }],
  },
  {
    id: 'next_tab',
    title: 'Onglet suivant',
    category: 'tabs',
    displayKey: 'Ctrl+Tab',
    primaryKey: { key: 'Tab', code: 'Tab', ctrl: true },
    aliases: [
      { key: ']', meta: true, shift: true },
      { key: 'ArrowRight', code: 'ArrowRight', meta: true, alt: true },
    ],
  },
  {
    id: 'prev_tab',
    title: 'Onglet précédent',
    category: 'tabs',
    displayKey: 'Ctrl+⇧+Tab',
    primaryKey: { key: 'Tab', code: 'Tab', ctrl: true, shift: true },
    aliases: [
      { key: '[', meta: true, shift: true },
      { key: 'ArrowLeft', code: 'ArrowLeft', meta: true, alt: true },
    ],
  },
  {
    id: 'select_tab_1',
    title: 'Aller au 1er onglet',
    category: 'tabs',
    displayKey: '⌘1',
    primaryKey: { key: '1', code: 'Digit1', meta: true },
    aliases: [{ key: '1', code: 'Digit1', ctrl: true }],
  },
  {
    id: 'select_tab_2',
    title: 'Aller au 2e onglet',
    category: 'tabs',
    displayKey: '⌘2',
    primaryKey: { key: '2', code: 'Digit2', meta: true },
    aliases: [{ key: '2', code: 'Digit2', ctrl: true }],
  },
  {
    id: 'select_tab_3',
    title: 'Aller au 3e onglet',
    category: 'tabs',
    displayKey: '⌘3',
    primaryKey: { key: '3', code: 'Digit3', meta: true },
    aliases: [{ key: '3', code: 'Digit3', ctrl: true }],
  },
  {
    id: 'select_tab_4',
    title: 'Aller au 4e onglet',
    category: 'tabs',
    displayKey: '⌘4',
    primaryKey: { key: '4', code: 'Digit4', meta: true },
    aliases: [{ key: '4', code: 'Digit4', ctrl: true }],
  },
  {
    id: 'select_tab_5',
    title: 'Aller au 5e onglet',
    category: 'tabs',
    displayKey: '⌘5',
    primaryKey: { key: '5', code: 'Digit5', meta: true },
    aliases: [{ key: '5', code: 'Digit5', ctrl: true }],
  },
  {
    id: 'select_tab_6',
    title: 'Aller au 6e onglet',
    category: 'tabs',
    displayKey: '⌘6',
    primaryKey: { key: '6', code: 'Digit6', meta: true },
    aliases: [{ key: '6', code: 'Digit6', ctrl: true }],
  },
  {
    id: 'select_tab_7',
    title: 'Aller au 7e onglet',
    category: 'tabs',
    displayKey: '⌘7',
    primaryKey: { key: '7', code: 'Digit7', meta: true },
    aliases: [{ key: '7', code: 'Digit7', ctrl: true }],
  },
  {
    id: 'select_tab_8',
    title: 'Aller au 8e onglet',
    category: 'tabs',
    displayKey: '⌘8',
    primaryKey: { key: '8', code: 'Digit8', meta: true },
    aliases: [{ key: '8', code: 'Digit8', ctrl: true }],
  },
  {
    id: 'select_last_tab',
    title: 'Aller au dernier onglet',
    category: 'tabs',
    displayKey: '⌘9',
    primaryKey: { key: '9', code: 'Digit9', meta: true },
    aliases: [{ key: '9', code: 'Digit9', ctrl: true }],
  },
  {
    id: 'close_window',
    title: 'Fermer la fenêtre',
    category: 'tabs',
    displayKey: '⌘⇧W',
    primaryKey: { key: 'w', code: 'KeyW', meta: true, shift: true },
    aliases: [{ key: 'w', code: 'KeyW', ctrl: true, shift: true }],
  },

  // ── Navigation ──
  {
    id: 'go_back',
    title: 'Page précédente',
    category: 'navigation',
    displayKey: '⌘[',
    primaryKey: { key: '[', meta: true },
    aliases: [
      { key: 'ArrowLeft', code: 'ArrowLeft', alt: true },
      { key: '[', ctrl: true },
    ],
  },
  {
    id: 'go_forward',
    title: 'Page suivante',
    category: 'navigation',
    displayKey: '⌘]',
    primaryKey: { key: ']', meta: true },
    aliases: [
      { key: 'ArrowRight', code: 'ArrowRight', alt: true },
      { key: ']', ctrl: true },
    ],
  },
  {
    id: 'reload',
    title: 'Recharger la page',
    category: 'navigation',
    displayKey: '⌘R',
    primaryKey: { key: 'r', code: 'KeyR', meta: true },
    aliases: [
      { key: 'F5', code: 'F5' },
      { key: 'r', code: 'KeyR', ctrl: true },
    ],
  },
  {
    id: 'reload_skip_cache',
    title: 'Recharger en ignorant le cache',
    category: 'navigation',
    displayKey: '⌘⇧R',
    primaryKey: { key: 'r', code: 'KeyR', meta: true, shift: true },
    aliases: [
      { key: 'r', code: 'KeyR', ctrl: true, shift: true },
      { key: 'F5', code: 'F5', shift: true },
    ],
  },
  {
    id: 'stop_loading',
    title: 'Arrêter le chargement',
    category: 'navigation',
    displayKey: 'Esc / ⌘.',
    primaryKey: { key: 'Escape', code: 'Escape' },
    allowInInput: false,
    aliases: [
      { key: '.', code: 'Period', meta: true },
      { key: '.', code: 'Period', ctrl: true },
    ],
  },
  {
    id: 'go_home',
    title: "Page d'accueil",
    category: 'navigation',
    displayKey: '⌘⇧H',
    primaryKey: { key: 'h', code: 'KeyH', meta: true, shift: true },
    aliases: [{ key: 'Home', code: 'Home', alt: true }],
  },
  {
    id: 'go_history',
    title: 'Ouvrir l’historique',
    category: 'navigation',
    displayKey: '⌘Y',
    primaryKey: { key: 'y', code: 'KeyY', meta: true },
    aliases: [
      { key: 'h', code: 'KeyH', ctrl: true },
      { key: 'y', code: 'KeyY', ctrl: true },
    ],
  },

  // ── Search & Find ──
  {
    id: 'quick_search',
    title: 'Recherche flottante rapide',
    category: 'search',
    displayKey: '⌘K',
    primaryKey: { key: 'k', code: 'KeyK', meta: true },
    aliases: [{ key: 'k', code: 'KeyK', ctrl: true }],
    allowInInput: true,
  },
  {
    id: 'focus_search',
    title: "Sélectionner la barre d'adresse",
    category: 'search',
    displayKey: '⌘L',
    primaryKey: { key: 'l', code: 'KeyL', meta: true },
    aliases: [{ key: 'l', code: 'KeyL', ctrl: true }],
    allowInInput: true,
  },
  {
    id: 'find_in_page',
    title: 'Rechercher dans la page',
    category: 'search',
    displayKey: '⌘F',
    primaryKey: { key: 'f', code: 'KeyF', meta: true },
    aliases: [{ key: 'f', code: 'KeyF', ctrl: true }],
    allowInInput: true,
  },
  {
    id: 'find_next',
    title: 'Occurrence suivante',
    category: 'search',
    displayKey: '⌘G / Entrée',
    primaryKey: { key: 'g', code: 'KeyG', meta: true },
    aliases: [{ key: 'g', code: 'KeyG', ctrl: true }],
    allowInInput: true,
  },
  {
    id: 'find_prev',
    title: 'Occurrence précédente',
    category: 'search',
    displayKey: '⌘⇧G',
    primaryKey: { key: 'g', code: 'KeyG', meta: true, shift: true },
    aliases: [{ key: 'g', code: 'KeyG', ctrl: true, shift: true }],
    allowInInput: true,
  },

  // ── View & Zoom ──
  {
    id: 'toggle_compact_mode',
    title: 'Basculer le mode compact Zen',
    category: 'view',
    displayKey: '⌘⌥C',
    primaryKey: { key: 'c', code: 'KeyC', meta: true, alt: true },
    aliases: [
      { key: 'c', code: 'KeyC', ctrl: true, alt: true },
      { key: 'f', code: 'KeyF', meta: true, shift: true },
    ],
  },
  {
    id: 'toggle_sidebar',
    title: 'Afficher / masquer la barre latérale',
    category: 'view',
    displayKey: '⌘B',
    primaryKey: { key: 'b', code: 'KeyB', meta: true },
    aliases: [{ key: 'b', code: 'KeyB', ctrl: true }],
  },
  {
    id: 'toggle_fullscreen',
    title: 'Activer / désactiver le plein écran',
    category: 'view',
    displayKey: '⌘Ctrl+F',
    primaryKey: { key: 'f', code: 'KeyF', meta: true, ctrl: true },
    aliases: [{ key: 'F11', code: 'F11' }],
  },
  {
    id: 'zoom_in',
    title: 'Zoom avant',
    category: 'view',
    displayKey: '⌘+',
    primaryKey: { key: '+', code: 'Equal', meta: true },
    aliases: [
      { key: '=', meta: true },
      { key: '+', ctrl: true },
      { key: '=', code: 'Equal', ctrl: true },
    ],
    allowInInput: false,
  },
  {
    id: 'zoom_out',
    title: 'Zoom arrière',
    category: 'view',
    displayKey: '⌘-',
    primaryKey: { key: '-', code: 'Minus', meta: true },
    aliases: [
      { key: '-', code: 'Minus', ctrl: true },
      { key: '_', meta: true },
    ],
    allowInInput: false,
  },
  {
    id: 'reset_zoom',
    title: 'Réinitialiser le zoom (100%)',
    category: 'view',
    displayKey: '⌘0',
    primaryKey: { key: '0', code: 'Digit0', meta: true },
    aliases: [{ key: '0', code: 'Digit0', ctrl: true }],
    allowInInput: false,
  },
  {
    id: 'toggle_force_dark',
    title: 'Inverser en mode sombre forcé',
    category: 'view',
    displayKey: '⌥⌘D',
    primaryKey: { key: 'd', code: 'KeyD', meta: true, alt: true },
    aliases: [{ key: 'd', code: 'KeyD', ctrl: true, alt: true }],
  },

  // ── Page Operations ──
  {
    id: 'copy_url',
    title: "Copier l'URL courante",
    category: 'page',
    displayKey: '⌘⇧C',
    primaryKey: { key: 'c', code: 'KeyC', meta: true, shift: true },
    aliases: [{ key: 'c', code: 'KeyC', ctrl: true, shift: true }],
  },
  {
    id: 'copy_url_markdown',
    title: "Copier l'URL au format Markdown",
    category: 'page',
    displayKey: '⌘⇧M',
    primaryKey: { key: 'm', code: 'KeyM', meta: true, shift: true },
    aliases: [{ key: 'm', code: 'KeyM', ctrl: true, shift: true }],
  },
  {
    id: 'print_page',
    title: 'Imprimer la page',
    category: 'page',
    displayKey: '⌘P',
    primaryKey: { key: 'p', code: 'KeyP', meta: true },
    aliases: [{ key: 'p', code: 'KeyP', ctrl: true }],
  },

  // ── Tools & Favorites ──
  {
    id: 'bookmark_page',
    title: 'Ajouter / retirer des favoris',
    category: 'tools',
    displayKey: '⌘D',
    primaryKey: { key: 'd', code: 'KeyD', meta: true },
    aliases: [{ key: 'd', code: 'KeyD', ctrl: true }],
  },
  {
    id: 'toggle_devtools',
    title: 'Inspecteur web (DevTools)',
    category: 'tools',
    displayKey: '⌥⌘I',
    primaryKey: { key: 'i', code: 'KeyI', meta: true, alt: true },
    aliases: [
      { key: 'F12', code: 'F12' },
      { key: 'i', code: 'KeyI', ctrl: true, shift: true },
    ],
  },
  {
    id: 'open_preferences',
    title: 'Préférences du navigateur',
    category: 'tools',
    displayKey: '⌘,',
    primaryKey: { key: ',', code: 'Comma', meta: true },
    aliases: [{ key: ',', code: 'Comma', ctrl: true }],
  },
  {
    id: 'shortcuts_help',
    title: 'Aide et liste des raccourcis clavier',
    category: 'tools',
    displayKey: '⌘/ ou ?',
    primaryKey: { key: '/', code: 'Slash', meta: true },
    aliases: [
      { key: '?', shift: true },
      { key: '/', code: 'Slash', ctrl: true },
    ],
    allowInInput: false,
  },
];

/**
 * Checks if a KeyboardEvent matches a specified shortcut combination.
 * Matches on both event.key and event.code to properly support all keyboard layouts (AZERTY, QWERTY, etc.)
 */
export function matchCombination(
  event: KeyboardEvent,
  combo: ShortcutKeyCombination
): boolean {
  const metaPressed = Boolean(combo.meta);
  const ctrlPressed = Boolean(combo.ctrl);
  const shiftPressed = Boolean(combo.shift);
  const altPressed = Boolean(combo.alt);

  // Cross-platform Cmd / Ctrl matching:
  const matchesMetaOrCtrl = metaPressed
    ? event.metaKey || event.ctrlKey
    : ctrlPressed
      ? event.ctrlKey
      : !event.metaKey && !event.ctrlKey;

  if (!matchesMetaOrCtrl) return false;
  if (Boolean(event.shiftKey) !== shiftPressed) return false;
  if (Boolean(event.altKey) !== altPressed) return false;

  // Key matching: check code first (layout-independent), then key
  if (combo.code && event.code && event.code.toLowerCase() === combo.code.toLowerCase()) {
    return true;
  }

  const eventKey = event.key;
  const targetKey = combo.key;

  return eventKey.toLowerCase() === targetKey.toLowerCase();
}

/**
 * Checks if a KeyboardEvent matches a registered BrowserShortcut (primary combo or any alias).
 */
export function matchesShortcut(
  event: KeyboardEvent,
  shortcut: BrowserShortcut
): boolean {
  if (matchCombination(event, shortcut.primaryKey)) {
    return true;
  }
  if (shortcut.aliases && shortcut.aliases.length > 0) {
    for (const alias of shortcut.aliases) {
      if (matchCombination(event, alias)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Helper to determine if an active element in the document is a text input,
 * textarea, or contentEditable editor where normal key typing should not trigger shortcuts.
 */
export function isTypingInInput(target: EventTarget | null): boolean {
  if (!target) return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    closest?: (selector: string) => unknown;
  };
  const tag = el.tagName?.toLowerCase?.();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (Boolean(el.isContentEditable)) return true;
  if (typeof el.closest === 'function' && Boolean(el.closest('.cm-editor'))) return true;
  return false;
}
