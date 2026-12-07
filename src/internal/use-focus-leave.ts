import { useEffect, useRef, type RefObject } from 'react';
import { useWriteOnCommit } from './use-write-on-commit';

/**
 * Calls `onLeave` when the focus leaves `rootRef` by the DOM, while `enabled`.
 *
 * The library's popups are not portaled: the popup of a Select, DatePicker or Combobox sits inside
 * the root in the DOM even though the top layer shows it elsewhere, so moving the focus into one
 * is not leaving. A popup that is portaled out of the root (another library's) counts as leaving.
 *
 * The `focusout` listener is on the document, in the bubble phase and not on the root: React's own
 * `onBlur` handlers are delegated below the document, so they run first, and a control that writes
 * its typed text in `onBlur` (NumberInput) has done so by the time `onLeave` reads it.
 *
 * A `relatedTarget` inside the root is not leaving, one outside is leaving at once, and none (a
 * click on nothing, the window losing the focus) is checked a task later: not leaving if the
 * document has no focus or the focus is back inside the root. A pending check is dropped when
 * `enabled` turns false, on unmount, and when a newer `focusout` arrives from the root.
 */
export function useFocusLeave(
  rootRef: RefObject<HTMLElement | null>,
  onLeave: () => void,
  enabled: boolean,
): void {
  const onLeaveRef = useRef(onLeave);
  useWriteOnCommit(() => {
    onLeaveRef.current = onLeave;
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    const doc = root.ownerDocument;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };

    const onFocusOut = (event: FocusEvent) => {
      if (!(event.target instanceof Node) || !root.contains(event.target)) return;
      clear();
      const next = event.relatedTarget;
      if (next instanceof Node) {
        if (!root.contains(next)) onLeaveRef.current();
        return;
      }
      timer = setTimeout(() => {
        timer = undefined;
        if (!doc.hasFocus()) return;
        if (doc.activeElement && root.contains(doc.activeElement)) return;
        onLeaveRef.current();
      }, 0);
    };

    doc.addEventListener('focusout', onFocusOut);
    return () => {
      doc.removeEventListener('focusout', onFocusOut);
      clear();
    };
  }, [rootRef, enabled]);
}
