import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent, RefObject } from 'react';
import { focusFirst, isVisible, returnFocus } from '../../internal/focus';
import { lockScroll } from '../../internal/lock-scroll';
import { getTopModal } from '../../internal/modal-stack';
import { hasOpenPopover } from '../../internal/popover';
import { isComposing } from '../../internal/roving';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { devWarn } from '../../internal/warn';
import type { AppShellSetOpenOptions } from './app-shell-context';

/** The first trigger that is shown, where focus goes when the one that opened the sheet is gone. */
const firstVisible = (triggers: Iterable<HTMLElement>) => [...triggers].find(isVisible);

export interface SheetOptions {
  /** Whether the sheet is open, as the state of the shell says. */
  open: boolean;
  /** Sets that state, and tells `onOpenChange`. */
  setOpenState: (open: boolean) => void;
  /** Whether the window is wide, as the shell renders it. */
  isWide: boolean;
  /** The media query of a wide screen at the breakpoint of the shell. */
  wideQuery: string;
  /** The root of the shell, whose direct children are the parts. */
  root: RefObject<HTMLDivElement | null>;
  /** The skip link, which is shut out with the parts. */
  skipLink: RefObject<HTMLAnchorElement | null>;
  /** The triggers that are mounted, in the order they mounted. */
  triggers: RefObject<Set<HTMLElement>>;
}

export interface Sheet {
  /** Whether the sheet is open on a narrow screen: the one state in which it does anything. */
  modal: boolean;
  /**
   * Whether the sheet has closed and is still on its way out. Nothing about it is open by then: this
   * is only for what is drawn.
   */
  closing: boolean;
  setOpen: (open: boolean, options?: AppShellSetOpenOptions) => void;
  /** Shuts out a part that mounts while the sheet is open, as the others are; returns the release. */
  shutOutLate: (element: HTMLElement) => () => void;
  /** The press and click handlers of the scrim. */
  onScrimPointerDown: () => void;
  onScrimClick: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * The sidebar as a modal sheet on a narrow screen (spec §3.4): what it does to the page while it is
 * open, how it closes, and where the focus goes when it has closed.
 *
 * The focus goes back to the trigger that opened it, or to the first trigger that is shown, on every
 * close: Esc, the scrim, the close button, a `setOpen(false)` of the context, or a parent that owns
 * `open` setting it false. Two closes leave it alone. One asks so (`returnFocus: false`). The other is
 * a window that grew wide: the sidebar is a column of the grid again, so focus in it stays where it
 * is; only focus that the wide frame does not show (the close button, which goes with the sheet, or
 * the head of an S2 sidebar) is taken to the trigger. Which close it was is decided when the sheet
 * is put away, from the window itself, as the effect that follows the window runs after that.
 *
 * A close on a narrow screen is over at once in all of that, and the sheet alone lags behind: it is
 * `closing` while it slides out, still drawn and `inert`.
 */
export function useSheet({
  open,
  setOpenState,
  isWide,
  wideQuery,
  root,
  skipLink,
  triggers,
}: SheetOptions): Sheet {
  // The sheet: the sidebar as a modal layer. On a wide screen `open` does nothing, and a parent that
  // keeps it true there gets the sheet back when the window narrows.
  const modal = open && !isWide;
  // Whether a sheet that was shown is still drawn. It is known before the render that closes the
  // sheet, so the commit which drops `data-open` already says that the sheet is on its way out: a
  // sidebar that was out of the layout for one style recalc would have nothing to slide from. (A
  // state set while rendering would do too, but React 18 then loses track of what `useMediaQuery`
  // last read, and misses the next change of the window.) A window that grew wide has the sidebar
  // back in the grid instead.
  const [drawn, setDrawn] = useState(false);
  const closing = drawn && !modal && !isWide;
  // The sidebar while the shell holds it inert, on its way out, and where the close left the focus.
  const leaving = useRef<HTMLElement | null>(null);
  const landed = useRef<Element | null>(null);
  const shutLeaving = useCallback((element: HTMLElement) => {
    if (element.inert) return;
    element.inert = true;
    leaving.current = element;
  }, []);
  const releaseLeaving = useCallback(() => {
    if (leaving.current) leaving.current.inert = false;
    leaving.current = null;
  }, []);
  // A window that is wide has no way out to wait for. The release is for the sheet's cleanup of the
  // same commit: a new `breakpoint` can widen the window while the cleanup, which has the old query,
  // still takes it for a narrow one.
  useIsoLayoutEffect(() => {
    if (!isWide) return;
    releaseLeaving();
    setDrawn(false);
  }, [isWide, releaseLeaving]);
  // What the shell made inert, so it releases that and nothing the caller made inert.
  const inerted = useRef(new Set<HTMLElement>());
  const modalRef = useRef(false);
  // The trigger that opened the sheet, and whether the close that comes asked to leave the focus;
  // both are forgotten once the sheet has closed, and the second also whenever the sheet shows.
  const opener = useRef<HTMLElement | null>(null);
  const keepFocus = useRef(false);
  const unmounting = useRef(false);

  const setOpen = useCallback(
    (next: boolean, { returnFocus: back = true, opener: from }: AppShellSetOpenOptions = {}) => {
      if (next) opener.current = from ?? null;
      // Only a close of the sheet that is shown says where its focus goes. A close that changes
      // nothing (a NavItem's handler runs on every click, the sheet closed or the window wide) must
      // not leave the word for a close that comes later, which may not pass here.
      if (modalRef.current) keepFocus.current = !next && !back;
      setOpenState(next);
    },
    [setOpenState],
  );

  const shutOutLate = useCallback((element: HTMLElement) => {
    if (modalRef.current && !element.inert) {
      element.inert = true;
      inerted.current.add(element);
    }
    // The release gives the element back as it was: a registration that runs again on the same element
    // while the sheet is open (StrictMode, an `<Activity>` shown again) would otherwise find it inert,
    // take it for the caller's, and leave it inert once the sheet has closed.
    return () => {
      if (inerted.current.delete(element)) element.inert = false;
    };
  }, []);

  // A press on the scrim while a popover in the sidebar is open (a menu, a Select) light-dismisses
  // that popover, and that is all it does, as a press outside a Dialog: by the click the popover is
  // gone, so whether it was open is noted when the press starts. A manual popover does not close on
  // a press, so it does not count.
  const pressDismissed = useRef(false);
  const onScrimPointerDown = useCallback(() => {
    const sidebar = root.current?.querySelector<HTMLElement>(':scope > .flg-app-shell-sidebar');
    pressDismissed.current = sidebar ? hasOpenPopover(sidebar) : false;
  }, [root]);

  const onScrimClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const dismissed = pressDismissed.current;
      pressDismissed.current = false;
      // A click that ends here after a selection that began in the sidebar has the shell as its
      // target, not this element, so it does not reach it.
      if (!dismissed && event.target === event.currentTarget) setOpen(false);
    },
    [setOpen],
  );

  // A window that grows wide closes the sheet. It is the crossing that counts, not the state: a parent
  // that keeps `open` true is not asked again until the window has been narrow once more. The state is
  // set directly: where the focus goes was decided when the sheet was put away, before this runs.
  const wasWide = useRef(isWide);
  useEffect(() => {
    if (isWide && !wasWide.current && open) setOpenState(false);
    wasWide.current = isWide;
  }, [isWide, open, setOpenState]);
  // Declared after the effect above, so on mount the window has the last word: a page that hydrates
  // on a wide screen renders the narrow frame once (`useMediaQuery` is false while hydrating), and
  // the render that follows is not a window that grew wide.
  useEffect(() => {
    wasWide.current = window.matchMedia?.(wideQuery).matches ?? false;
  }, [wideQuery]);

  // Declared before the sheet's effect, so on unmount its cleanup runs first and tells that one that
  // the shell is going, not the sheet closing: then there is nowhere to send the focus.
  useIsoLayoutEffect(() => {
    unmounting.current = false;
    return () => {
      unmounting.current = true;
    };
  }, []);

  // Everything the sheet does to the page, done after the commit that shows it and undone in the one
  // that hides it. `inert` goes on as a DOM property: React 18.3 does not know it as a boolean
  // attribute, and 19 does, so a prop would differ between them.
  useIsoLayoutEffect(() => {
    // The narrow frame that a page hydrating on a wide screen renders once shows no sheet, whatever
    // the render says: nothing of it is done, so the page is neither shut out, locked nor focused.
    const shown = modal && !window.matchMedia?.(wideQuery).matches;
    modalRef.current = shown;
    if (!shown) return undefined;
    // This effect also runs again with the sheet still open (another breakpoint), after a cleanup
    // that took it for a close.
    releaseLeaving();
    // A sheet that shows starts with the focus going back, whatever opened it: the trigger, the
    // context, or a parent that set `open` itself.
    keepFocus.current = false;
    // The parts register in effects that run after this one, so the shell finds its direct children
    // in the document, which is also where `inert` and the focus are about.
    const shell = root.current;
    const sidebar =
      shell?.querySelector<HTMLElement>(':scope > .flg-app-shell-sidebar') ?? undefined;
    const shutOut = [
      skipLink.current,
      ...(shell?.querySelectorAll<HTMLElement>(
        ':scope > :is(.flg-app-shell-header, .flg-app-shell-main, .flg-app-shell-footer)',
      ) ?? []),
    ];
    for (const element of shutOut) {
      if (element && !element.inert) {
        element.inert = true;
        inerted.current.add(element);
      }
    }
    if (
      shutOut.some(
        (element) => element?.matches('.flg-toaster') || element?.querySelector('.flg-toaster'),
      )
    ) {
      devWarn(
        '<Toaster> is inside a part of <AppShell> that goes inert while the navigation is open, so its toasts cannot be reached. Render it outside <AppShell> or as its direct child.',
      );
    }
    const release = lockScroll();
    if (sidebar) focusFirst(sidebar);
    setDrawn(true);

    const onKeyDown = (event: KeyboardEvent) => {
      // While text is being composed, Esc is the input method's: it cancels the candidates.
      if (event.key !== 'Escape' || event.defaultPrevented || isComposing({ nativeEvent: event })) {
        return;
      }
      // A dialog opened from the sidebar takes the key, and so does a popover open in it that Esc
      // closes: the browser closes that one as the default action of this very key press.
      if (getTopModal() || (sidebar && hasOpenPopover(sidebar))) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      modalRef.current = false;
      for (const element of inerted.current) element.inert = false;
      inerted.current.clear();
      release();
      const from = opener.current;
      const keep = keepFocus.current;
      opener.current = null;
      keepFocus.current = false;
      if (unmounting.current) return;
      // The cleanup runs in the commit that hides the sheet, before the effect that follows the
      // window: the window itself says whether it grew wide. Focus that the wide frame no longer
      // shows (the close button, gone with the sheet; the head of an S2 sidebar, brand link and
      // all, which is `display: none` there) is lost, and an engine may keep it on the hidden
      // element rather than drop it to the body: either way it is taken to the trigger.
      if (window.matchMedia?.(wideQuery).matches) {
        if (keep) return;
        const active = document.activeElement;
        if (active === null || active === document.body || !isVisible(active)) {
          firstVisible(triggers.current)?.focus({ preventScroll: true });
        }
        return;
      }
      const gone = root.current?.querySelector<HTMLElement>(':scope > .flg-app-shell-sidebar');
      // A trigger in the sidebar is still shown at this moment, and is about to go with it.
      const visible = firstVisible([...triggers.current].filter((one) => !gone?.contains(one)));
      if (!keep) returnFocus(from?.isConnected ? from : visible, sidebar, visible);
      // The sidebar stays drawn while it slides out, and has to be shut before React, later in this
      // commit, gives the focus back to the element that had it: it would take it from the trigger.
      // Focus still in it is let go, as it is when the sidebar leaves the layout at once.
      if (!gone) return;
      shutLeaving(gone);
      const held = document.activeElement;
      if (held instanceof HTMLElement && gone.contains(held)) held.blur();
      landed.current = document.activeElement;
    };
  }, [modal, setOpen, wideQuery, root, skipLink, triggers, shutLeaving, releaseLeaving]);

  // The way out. Declared after the sheet's effect, which sends the focus away first. Asking the
  // sidebar for its animations starts the transition; where there is none (0ms, no
  // `getAnimations`), the state is set again before the browser paints. Only the sidebar's own are
  // waited for, and none that never ends; the scrim fades for as long as the sidebar slides.
  useIsoLayoutEffect(() => {
    if (!closing) return undefined;
    const sidebar = root.current?.querySelector<HTMLElement>(':scope > .flg-app-shell-sidebar');
    if (sidebar) shutLeaving(sidebar);
    // Where `inert` is not known (jsdom), React has just given the focus back to what had it in the
    // sidebar, which was still there to take it: it goes where the close had left it.
    const held = document.activeElement;
    if (held instanceof HTMLElement && sidebar?.contains(held)) {
      const to = landed.current;
      if (to instanceof HTMLElement && to !== document.body) to.focus({ preventScroll: true });
      else held.blur();
    }
    landed.current = null;
    const running = (sidebar?.getAnimations?.() ?? []).filter(
      (animation) => animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
    );
    let current = true;
    if (running.length === 0) setDrawn(false);
    else {
      // A transition that is cancelled rejects: it has ended too.
      void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
        if (current) setDrawn(false);
      });
    }
    return () => {
      current = false;
      releaseLeaving();
    };
  }, [closing, root, shutLeaving, releaseLeaving]);

  return { modal, closing, setOpen, shutOutLate, onScrimPointerDown, onScrimClick };
}
