import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Keyboard,
  Compass,
  Layout,
  FileText,
  Bookmark,
  Sparkles,
} from 'lucide-react';
import {
  BROWSER_SHORTCUTS,
  SHORTCUT_CATEGORIES,
  type BrowserShortcut,
  type ShortcutCategory,
} from '../browserShortcuts';

interface BrowserShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORY_ICONS: Record<ShortcutCategory, React.ReactNode> = {
  tabs: <Layout size={14} className="text-blue-400" />,
  navigation: <Compass size={14} className="text-emerald-400" />,
  search: <Search size={14} className="text-amber-400" />,
  view: <Sparkles size={14} className="text-purple-400" />,
  page: <FileText size={14} className="text-rose-400" />,
  tools: <Bookmark size={14} className="text-cyan-400" />,
};

export function BrowserShortcutsModal({
  isOpen,
  onClose,
}: BrowserShortcutsModalProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    ShortcutCategory | 'all'
  >('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setSearch('');
      setSelectedCategory('all');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const filteredShortcuts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BROWSER_SHORTCUTS.filter((sc) => {
      if (selectedCategory !== 'all' && sc.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        sc.title.toLowerCase().includes(q) ||
        sc.displayKey.toLowerCase().includes(q) ||
        (sc.description && sc.description.toLowerCase().includes(q))
      );
    });
  }, [search, selectedCategory]);

  const groupedShortcuts = useMemo(() => {
    const map = new Map<ShortcutCategory, BrowserShortcut[]>();
    for (const sc of filteredShortcuts) {
      const list = map.get(sc.category) || [];
      list.push(sc);
      map.set(sc.category, list);
    }
    return map;
  }, [filteredShortcuts]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in-0 duration-150 select-none"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-2xl max-h-[82vh] rounded-2xl border border-border/80 bg-card/95 backdrop-blur-2xl shadow-2xl text-foreground overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
              <Keyboard size={18} />
            </div>
            <div>
              <h2 id="shortcuts-modal-title" className="text-sm font-semibold text-foreground">
                Raccourcis clavier du navigateur
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Navigation rapide et productivité inspirée de Zen Browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l'aide des raccourcis clavier"
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Search & Category filter */}
        <div className="px-5 pt-3 pb-2 border-b border-border/40 space-y-2.5 bg-muted/20">
          <div className="relative flex items-center rounded-lg border border-border/70 bg-background px-2.5 py-1.5 text-xs shadow-xs focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20">
            <Search size={14} className="text-muted-foreground mr-2 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un raccourci (ex: onglet, zoom, compact, markdown...)"
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground/60 outline-none select-text"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Effacer la recherche de raccourcis"
                className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              Tous ({BROWSER_SHORTCUTS.length})
            </button>
            {(Object.keys(SHORTCUT_CATEGORIES) as ShortcutCategory[]).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {CATEGORY_ICONS[cat]}
                  <span>{SHORTCUT_CATEGORIES[cat].label}</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Shortcuts list container */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-5">
          {groupedShortcuts.size === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <p className="text-sm">Aucun raccourci ne correspond à "{search}"</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('all');
                }}
                className="mt-2 text-xs text-primary-text hover:underline font-medium cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            Array.from(groupedShortcuts.entries()).map(([cat, list]) => (
              <div key={cat} className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground tracking-wide uppercase">
                  {CATEGORY_ICONS[cat]}
                  <span>{SHORTCUT_CATEGORIES[cat].label}</span>
                  <span className="text-[10px] text-muted-foreground/60 font-mono">
                    ({list.length})
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-card/60 divide-y divide-border/40 overflow-hidden shadow-2xs">
                  {list.map((sc) => (
                    <div
                      key={sc.id}
                      className="flex items-center justify-between px-3.5 py-2 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex flex-col pr-3">
                        <span className="text-xs font-medium text-foreground">
                          {sc.title}
                        </span>
                        {sc.description && (
                          <span className="text-[10px] text-muted-foreground">
                            {sc.description}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {sc.displayKey.split(' ou ').map((k, i) => (
                          <React.Fragment key={k}>
                            {i > 0 && (
                              <span className="text-[10px] text-muted-foreground/60 px-0.5">
                                ou
                              </span>
                            )}
                            <kbd className="inline-flex items-center justify-center min-w-6 px-2 py-0.5 rounded-md border border-border/80 bg-muted/80 text-[11px] font-mono font-semibold text-foreground shadow-2xs">
                              {k}
                            </kbd>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-2.5 border-t border-border/60 bg-muted/20 text-[11px] text-muted-foreground">
          <span>
            Appuyez sur <kbd className="px-1 py-0.5 rounded bg-muted border border-border/70 font-mono font-semibold text-[10px]">Échap</kbd> pour fermer
          </span>
          <span className="font-mono text-[10px]">
            {filteredShortcuts.length} raccourcis disponibles
          </span>
        </div>
      </div>
    </div>
  );
}
