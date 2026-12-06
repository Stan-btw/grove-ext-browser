import { useCallback, useEffect, useRef, useState } from 'react';
import { insertionIndexAt } from './browserUtils';
import type { TabSection } from './tabSections';

/**
 * Travel (px) a press must cover before it is treated as a drag.
 *
 * Below this the gesture stays a plain click, so selecting a tab never depends
 * on holding the pointer perfectly still.
 */
const DRAG_THRESHOLD_PX = 4;

/** Marks every row/tile the hook hit-tests, so items can be found from the DOM. */
export const TAB_ROW_ATTR = 'data-tab-row';

/** Marks each section container (`essential` | `pinned` | `normal`). */
export const TAB_SECTION_ATTR = 'data-tab-section';

export interface TabDropTarget {
  section: TabSection;
  index: number;
}

export interface UseTabDragOptions {
  /** Called on release with the target section and insertion slot (0..sectionCount). */
  onDrop: (tabId: number, section: TabSection, insertionIndex: number) => void;
  /** Optional hook invoked during active drags so external drop zones (e.g. Split View) can highlight. */
  onDragMove?: (info: { tabId: number; clientX: number; clientY: number } | null) => void;
  /** Optional external drop handler; return `true` to consume the drop and skip sidebar reordering. */
  onExternalDrop?: (tabId: number, clientX: number, clientY: number) => boolean;
}

export interface UseTabDragResult {
  /** Id of the tab currently being dragged, or `null`. */
  draggingId: number | null;
  /** Section and slot the drag is hovering, or `null` when idle. */
  dropTarget: TabDropTarget | null;
  /** Attach to the scrolling list that owns the sections, as `ref={setListElement}`. */
  setListElement: (element: HTMLDivElement | null) => void;
  /** Call from a row/tile's `onPointerDown`. */
  startDrag: (event: React.PointerEvent, tabId: number) => void;
  /**
   * Call from a row/tile's `onClick` before selecting. Returns `true` once when
   * the click is the tail end of a drag, so the drop does not also switch tabs.
   */
  consumeClickSuppression: () => boolean;
}

interface PendingDrag {
  tabId: number;
  startX: number;
  startY: number;
  started: boolean;
}

/**
 * Computes insertion slot inside a 2D grid (Essentials tiles) from pointer
 * coordinates by comparing row bands vertically and tile midpoints horizontally.
 */
export function gridInsertionIndexAt(
  tiles: Array<{ left: number; top: number; width: number; height: number }>,
  clientX: number,
  clientY: number
): number {
  let index = 0;
  for (const tile of tiles) {
    const bottom = tile.top + tile.height;
    if (clientY > bottom) {
      index += 1;
    } else if (clientY >= tile.top && clientX > tile.left + tile.width / 2) {
      index += 1;
    } else if (clientY < tile.top) {
      break;
    }
  }
  return index;
}

/**
 * Pointer-driven reordering across the 3 sidebar tab sections
 * (`essential`, `pinned`, `normal`).
 */
export function useTabDrag({
  onDrop,
  onDragMove,
  onExternalDrop,
}: UseTabDragOptions): UseTabDragResult {
  const listElRef = useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<TabDropTarget | null>(null);

  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;
  const onDragMoveRef = useRef(onDragMove);
  onDragMoveRef.current = onDragMove;
  const onExternalDropRef = useRef(onExternalDrop);
  onExternalDropRef.current = onExternalDrop;

  const pendingRef = useRef<PendingDrag | null>(null);
  const suppressClickRef = useRef(false);

  const setListElement = useCallback((element: HTMLDivElement | null) => {
    listElRef.current = element;
  }, []);

  const listenersRef = useRef<{
    move: (event: PointerEvent) => void;
    end: (event: PointerEvent) => void;
  } | null>(null);

  const detach = () => {
    const listeners = listenersRef.current;
    if (!listeners) return;
    window.removeEventListener('pointermove', listeners.move);
    window.removeEventListener('pointerup', listeners.end);
    window.removeEventListener('pointercancel', listeners.end);
    listenersRef.current = null;
  };

  useEffect(() => detach, []);

  const targetAt = (clientX: number, clientY: number): TabDropTarget => {
    const list = listElRef.current;
    if (!list) return { section: 'normal', index: 0 };

    const sectionEls = Array.from(
      list.querySelectorAll<HTMLElement>(`[${TAB_SECTION_ATTR}]`)
    );
    if (sectionEls.length === 0) {
      const rows = Array.from(list.querySelectorAll<HTMLElement>(`[${TAB_ROW_ATTR}]`)).map(
        (row) => {
          const rect = row.getBoundingClientRect();
          return { top: rect.top, height: rect.height };
        }
      );
      return { section: 'normal', index: insertionIndexAt(rows, clientY) };
    }

    let chosenEl = sectionEls[sectionEls.length - 1];
    for (let i = 0; i < sectionEls.length; i++) {
      const rect = sectionEls[i].getBoundingClientRect();
      if (clientY <= rect.bottom) {
        chosenEl = sectionEls[i];
        break;
      }
    }

    const rawSection = chosenEl.getAttribute(TAB_SECTION_ATTR);
    const section: TabSection =
      rawSection === 'essential' || rawSection === 'pinned' || rawSection === 'normal'
        ? rawSection
        : 'normal';

    const items = Array.from(chosenEl.querySelectorAll<HTMLElement>(`[${TAB_ROW_ATTR}]`));
    if (section === 'essential') {
      const tiles = items.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      });
      return { section, index: gridInsertionIndexAt(tiles, clientX, clientY) };
    }

    const rows = items.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, height: r.height };
    });
    return { section, index: insertionIndexAt(rows, clientY) };
  };

  const startDrag = (event: React.PointerEvent, tabId: number) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, select')) return;

    suppressClickRef.current = false;
    pendingRef.current = {
      tabId,
      startX: event.clientX,
      startY: event.clientY,
      started: false,
    };

    detach();
    const move = (e: PointerEvent) => {
      const pending = pendingRef.current;
      if (!pending) return;
      if (!pending.started) {
        const dx = e.clientX - pending.startX;
        const dy = e.clientY - pending.startY;
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        pending.started = true;
        suppressClickRef.current = true;
        setDraggingId(pending.tabId);
      }
      setDropTarget(targetAt(e.clientX, e.clientY));
      onDragMoveRef.current?.({ tabId: pending.tabId, clientX: e.clientX, clientY: e.clientY });
    };
    const end = (e: PointerEvent) => {
      detach();
      const pending = pendingRef.current;
      pendingRef.current = null;
      onDragMoveRef.current?.(null);
      if (pending?.started) {
        const consumed = onExternalDropRef.current?.(pending.tabId, e.clientX, e.clientY);
        if (!consumed) {
          const drop = targetAt(e.clientX, e.clientY);
          onDropRef.current(pending.tabId, drop.section, drop.index);
        }
      } else {
        suppressClickRef.current = false;
      }
      setDraggingId(null);
      setDropTarget(null);
    };

    listenersRef.current = { move, end };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const consumeClickSuppression = () => {
    if (!suppressClickRef.current) return false;
    suppressClickRef.current = false;
    return true;
  };

  return { draggingId, dropTarget, setListElement, startDrag, consumeClickSuppression };
}
