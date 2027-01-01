import { useState } from 'react';
import type { RefObject } from 'react';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';

/**
 * Whether the scroll frame of a Table has something to scroll: the table is wider or taller than
 * the room the frame gives it. One ResizeObserver watches the frame and the table, since either
 * one changing can decide it, and the state is set only when the answer changes, so a resize that
 * leaves it as it was does not render again (and cannot start a loop of resize reports). While rows
 * of a List in a cell slide, the last answer stays, and a MutationObserver tells when they are in
 * their places. Where there is no ResizeObserver, as in jsdom, nothing is measured and the answer
 * stays false.
 */
export function useScrollable(
  frameRef: RefObject<HTMLElement | null>,
  tableRef: RefObject<HTMLElement | null>,
): boolean {
  const [scrollable, setScrollable] = useState(false);
  useIsoLayoutEffect(() => {
    const frame = frameRef.current;
    const table = tableRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return undefined;
    let last = false;
    const look = () => {
      // When a row goes, the ones under it slide up from below the table. On their way the frame has
      // more to scroll than it has once they are there. `internal/list-motion.tsx` gives the frame
      // this attribute, and takes it off when the last row is in its place.
      if (frame.hasAttribute('data-flg-sliding')) return;
      // Overflow of 1px is rounding, not something to scroll: WebKit reports it at some fractional
      // widths while the table fits, and the frame would become a region with a tab stop for nothing.
      const next =
        frame.scrollWidth - frame.clientWidth > 1 || frame.scrollHeight - frame.clientHeight > 1;
      if (next === last) return;
      last = next;
      setScrollable(next);
    };
    const observer = new ResizeObserver(look);
    observer.observe(frame);
    if (table) observer.observe(table);
    const slides = new MutationObserver(look);
    slides.observe(frame, { attributeFilter: ['data-flg-sliding'] });
    // The first look is before the first paint, so the frame has its role as soon as it shows.
    look();
    return () => {
      observer.disconnect();
      slides.disconnect();
    };
  }, [frameRef, tableRef]);
  return scrollable;
}
