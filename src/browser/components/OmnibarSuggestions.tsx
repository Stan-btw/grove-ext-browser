import React from 'react';
import { ArrowUpRight, Bookmark, Clock } from 'lucide-react';
import { extractDomain, type OmnibarSuggestion } from '../browserUtils';
import { FaviconIcon } from './FaviconIcon';

export interface OmnibarSuggestionsProps {
  suggestions: OmnibarSuggestion[];
  /** Highlighted row, or `-1` while the keyboard has not picked one. */
  activeIndex: number;
  onHover: (index: number) => void;
  onSelect: (suggestion: OmnibarSuggestion) => void;
  /** Runs before the row's own action, to keep the input's selection. */
  onPointerDown?: (event: React.PointerEvent) => void;
}

/**
 * Dropdown of history and bookmark matches under the omnibar.
 *
 * Drawn by the renderer, which means it is only visible while `BrowserView`
 * has the renderer raised above the page -- see `setOverlayMode`. Rows are
 * selected through pointer *down* rather than click, because the blur that
 * follows a pointer-down would otherwise close the list before the click
 * lands on it.
 */
export function OmnibarSuggestions({
  suggestions,
  activeIndex,
  onHover,
  onSelect,
  onPointerDown,
}: OmnibarSuggestionsProps) {
  if (suggestions.length === 0) return null;

  return (
    <div
      data-no-drag="true"
      role="listbox"
      aria-label="Suggestions"
      className="absolute top-full left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-border/80 bg-popover/95 py-1 shadow-2xl backdrop-blur-xl animate-in fade-in-0 zoom-in-95 duration-150"
      onPointerDown={onPointerDown}
    >
      {suggestions.map((suggestion, index) => (
        <button
          key={`${suggestion.kind}:${suggestion.url}`}
          type="button"
          role="option"
          aria-selected={index === activeIndex}
          onMouseEnter={() => onHover(index)}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => onSelect(suggestion)}
          title={suggestion.url}
          className={`flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left transition-colors ${
            index === activeIndex ? 'bg-muted' : 'hover:bg-muted/60'
          }`}
        >
          <FaviconIcon url={suggestion.url} title={suggestion.title} />

          <span className="min-w-0 flex-1 truncate text-xs text-foreground">
            {suggestion.title}
          </span>

          <span className="hidden max-w-[40%] shrink-0 truncate text-[10px] text-muted-foreground sm:inline">
            {extractDomain(suggestion.url)}
          </span>

          <span
            className="flex size-4 shrink-0 items-center justify-center text-muted-foreground/70"
            title={suggestion.kind === 'bookmark' ? 'Marque-page' : 'Historique'}
          >
            {suggestion.kind === 'bookmark' ? <Bookmark size={10} /> : <Clock size={10} />}
          </span>

          {index === activeIndex && (
            <ArrowUpRight size={11} className="shrink-0 text-muted-foreground" />
          )}
        </button>
      ))}
    </div>
  );
}
