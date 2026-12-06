import React, { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import { faviconHost } from '../browserUtils';

/**
 * Memoised icon lookups, keyed by host.
 *
 * The backend caches on disk, so this is only here to spare the IPC round trip
 * when the user flips between tabs. `null` is a real answer -- "this site has
 * no icon" -- and is memoised too, so we stop asking for it.
 *
 * Shared by the tab list, the bookmarks list and the history view, so a host
 * fetched in one place is not fetched again in another.
 */
const faviconCache = new Map<string, string | null>();

/**
 * Resolves a page's favicon through the backend, returning a `data:` URL.
 *
 * Renders `null` until the icon arrives (and forever after if there isn't one),
 * so callers should be prepared to draw a placeholder.
 */
function useFavicon(url?: string | null): string | null {
  const host = faviconHost(url);
  const [icon, setIcon] = useState<string | null>(() =>
    host ? (faviconCache.get(host) ?? null) : null
  );

  useEffect(() => {
    if (!host) {
      setIcon(null);
      return;
    }
    const memoised = faviconCache.get(host);
    if (memoised !== undefined) {
      setIcon(memoised);
      return;
    }

    let cancelled = false;
    window.grove.browser
      ?.fetchFavicon?.(host)
      .then((dataUrl) => {
        faviconCache.set(host, dataUrl ?? null);
        if (!cancelled) setIcon(dataUrl ?? null);
      })
      .catch(() => {
        faviconCache.set(host, null);
        if (!cancelled) setIcon(null);
      });

    return () => {
      cancelled = true;
    };
  }, [host]);

  return icon;
}

export function FaviconIcon({
  url,
  title,
  className,
}: {
  url: string;
  title: string;
  size?: number;
  className?: string;
}) {
  const [hasError, setHasError] = useState(false);
  const faviconUrl = useFavicon(url);

  if (!faviconUrl || hasError) {
    return <Globe size={13} className={className} />;
  }

  return (
    <img
      src={faviconUrl}
      alt={title}
      onError={() => setHasError(true)}
      className={`size-3.5 shrink-0 rounded-xs object-contain ${className || ''}`}
      loading="lazy"
    />
  );
}
