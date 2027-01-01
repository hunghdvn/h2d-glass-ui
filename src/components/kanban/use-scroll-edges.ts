import { useRef } from 'react';
import type { RefObject } from 'react';
import { isTabbableKind, TABBABLE_KIND_ATTRIBUTES } from '../../internal/focus';
import { zoomOf } from '../../internal/layout-scale';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';

export interface ScrollEdgesOptions {
  /** The axis the box scrolls along. */
  axis: 'x' | 'y';
  /** The name of the box while it is a group that Tab reaches. */
  name: { 'aria-labelledby'?: string; 'aria-label'?: string };
}

const GROUP = ['tabindex', 'role', 'aria-labelledby', 'aria-label'] as const;

/**
 * Whether anything inside `box` is a Tab stop (`isTabbableKind`, as `getTabbableKinds` reads them),
 * stopping at the first: a column of links answers at its first card. `tabIndex` is read first, as
 * it is cheap and every Tab stop has one of 0 or more. What only fades there, as a card that was
 * deleted, is none.
 */
function holdsTabStop(box: HTMLElement): boolean {
  for (const element of box.getElementsByTagName('*')) {
    if (
      (element as HTMLElement).tabIndex >= 0 &&
      isTabbableKind(element) &&
      !element.closest('[data-flg-leaving]')
    ) {
      return true;
    }
  }
  return false;
}

/**
 * How long what is in `box` is from top to bottom, where `content`, the last thing in it, lies. A
 * card that slides up to its place makes `scrollHeight` longer than that, and nothing says when it
 * has arrived (`list-motion.tsx`).
 */
function heightAtRest(box: HTMLElement, content: HTMLElement): number {
  const zoom = zoomOf(box);
  const end = content.getBoundingClientRect().bottom - box.getBoundingClientRect().top;
  const padding = Number.parseFloat(getComputedStyle(box).paddingBottom) || 0;
  const height = end / zoom - box.clientTop + box.scrollTop + padding;
  return Math.max(box.clientHeight, Math.round(height));
}

/**
 * Marks a scroll box for its fades, straight on the DOM and without a render (spec §3.12):
 * `data-overflow` while its content is more than 1px longer than the box, and while it is,
 * `data-at-start` and `data-at-end` within 1px of either edge. A box that overflows with nothing
 * inside that Tab reaches (plain cards) becomes a named group with a tab stop of its own, so the
 * keyboard can scroll it in every engine (spec §3.5, Claude chốt 4); while it has the focus it
 * keeps that stop, and loses it at the first look after the focus leaves.
 *
 * The first look is in the layout effect of the mount, before the first paint. After that, a
 * scroll, a resize of the box or its content (where there is a ResizeObserver), a change inside of
 * what Tab can reach (where there is a MutationObserver: an element put in or taken out, or one of
 * `TABBABLE_KIND_ATTRIBUTES` written), a commit of the owner and the focus leaving the box each
 * ask for one look in the next animation frame. Nothing is written on the server; on unmount, the
 * hook takes off what it wrote and nothing else.
 */
export function useScrollEdges(
  boxRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  options: ScrollEdgesOptions,
): void {
  const optionsRef = useRef(options);
  const scheduleRef = useRef<((all: boolean) => void) | null>(null);
  // Each commit of the owner can change the content, and with it what Tab reaches inside.
  useIsoLayoutEffect(() => {
    optionsRef.current = options;
    scheduleRef.current?.(true);
  });
  useIsoLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const content = contentRef.current;
    const written = new Set<string>();
    const write = (name: string, value: string | null) => {
      if (value === null) {
        if (written.delete(name)) box.removeAttribute(name);
        return;
      }
      // An attribute the box already had with this value is the caller's, not the hook's.
      if (box.getAttribute(name) === value) return;
      box.setAttribute(name, value);
      written.add(name);
    };
    // Whether something inside is a Tab stop, as last looked; a scroll does not change it.
    let tabbable: boolean | null = null;
    const look = (all: boolean) => {
      const { axis, name } = optionsRef.current;
      let size = axis === 'x' ? box.scrollWidth : box.scrollHeight;
      if (axis === 'y' && content && box.hasAttribute('data-flg-sliding')) {
        size = heightAtRest(box, content);
      }
      const room = axis === 'x' ? box.clientWidth : box.clientHeight;
      const scrolled = axis === 'x' ? box.scrollLeft : box.scrollTop;
      // 1px is rounding, not something to scroll (as in Tabs and Table).
      const overflow = size - room > 1;
      write('data-overflow', overflow ? '' : null);
      write('data-at-start', overflow && scrolled <= 1 ? '' : null);
      write('data-at-end', overflow && scrolled + room >= size - 1 ? '' : null);
      if (!overflow) tabbable = null;
      else if (all || tabbable === null) tabbable = holdsTabStop(box);
      // Taking the stop off the box that has the focus would drop the focus to the page.
      const keep = written.has('tabindex') && box.ownerDocument.activeElement === box;
      if ((overflow && !tabbable) || keep) {
        write('tabindex', '0');
        write('role', 'group');
        write('aria-labelledby', name['aria-labelledby'] ?? null);
        write('aria-label', name['aria-label'] ?? null);
      } else {
        for (const attribute of GROUP) write(attribute, null);
      }
    };
    let frame: number | null = null;
    let all = false;
    const schedule = (everything: boolean) => {
      all ||= everything;
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const whole = all;
        all = false;
        look(whole);
      });
    };
    const onScroll = () => schedule(false);
    // Only the focus leaving the box itself changes its stop: a control inside that loses it
    // (the arrow keys going from card to card) changes nothing that Tab reaches.
    const onFocusOut = (event: FocusEvent) => {
      if (event.target === box) schedule(true);
    };
    box.addEventListener('scroll', onScroll, { passive: true });
    box.addEventListener('focusout', onFocusOut);
    // The look waits for a frame here too: a look that changes the box's size within the report
    // would make the observer report again in the same frame, a "loop" error.
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => schedule(true));
      observer.observe(box);
      if (content && content !== box) observer.observe(content);
    }
    // What Tab can reach inside also changes with no commit of the owner and no change of size:
    // the app's own code in a card, or a box inside this one (a column body in the row of columns)
    // whose own look writes or takes off its `tabindex`. The box's own attributes are its writes.
    let mutations: MutationObserver | undefined;
    if (typeof MutationObserver !== 'undefined') {
      mutations = new MutationObserver((records) => {
        if (records.some((record) => record.type === 'childList' || record.target !== box)) {
          schedule(true);
        }
      });
      mutations.observe(box, {
        subtree: true,
        childList: true,
        attributeFilter: [...TABBABLE_KIND_ATTRIBUTES],
      });
    }
    scheduleRef.current = schedule;
    look(true);
    return () => {
      scheduleRef.current = null;
      if (frame !== null) cancelAnimationFrame(frame);
      observer?.disconnect();
      mutations?.disconnect();
      box.removeEventListener('scroll', onScroll);
      box.removeEventListener('focusout', onFocusOut);
      for (const name of written) box.removeAttribute(name);
    };
  }, [boxRef, contentRef]);
}
