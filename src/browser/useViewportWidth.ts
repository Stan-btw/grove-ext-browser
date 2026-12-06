import { useEffect, useState } from 'react';

/**
 * Browser window inner width, kept in sync with OS resize events.
 *
 * The browser window is a resizable Tauri window rather than a full-screen
 * view, so layout decisions cannot rely on CSS media queries alone: the native
 * page webview is positioned from measured renderer geometry, and that geometry
 * has to exist in JS anyway.
 */
export function useViewportWidth(): number {
  const [width, setWidth] = useState(() =>
    typeof window === 'undefined' ? 1200 : window.innerWidth
  );

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    // A first paint can be laid out before the OS reports the final size.
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return width;
}
