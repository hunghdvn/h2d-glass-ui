import { useEffect, useRef, type RefObject } from 'react';
import { CONTROL_SELECTOR } from './controls';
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
 *
 * WebKit focuses no button, checkbox or radio that is pressed: the focus leaves for nowhere, or to
 * a focusable ancestor of the root (a Tabs panel, a Dialog). A press inside the root is not leaving
 * when the `focusout` says one of those two, and a task later, if the focus is still nowhere or on
 * that ancestor, it is given to what was pressed (the control of a pressed label), as the other
 * engines do, so that a later press outside still leaves. Any other `relatedTarget` outside the
 * root is leaving at once, press or not: a popup portaled out of the root that opens on the press
 * and takes the focus keeps it. So does one that takes the focus within the task after it went
 * nowhere.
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
    let pressed: Element | null = null;
    let pressTimer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };

    const onPress = (event: Event) => {
      const target = event.target;
      pressed = target instanceof Element && root.contains(target) ? target : null;
      if (pressTimer !== undefined) clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        pressTimer = undefined;
        pressed = null;
      }, 0);
    };

    const onFocusOut = (event: FocusEvent) => {
      if (!(event.target instanceof Node) || !root.contains(event.target)) return;
      clear();
      const byPress = pressed;
      const next = event.relatedTarget;
      if (next instanceof Node && root.contains(next)) return;
      // A press defers only a focus that went nowhere or to an ancestor of the root (WebKit).
      if (next instanceof Node && !(byPress && next.contains(root))) {
        onLeaveRef.current();
        return;
      }
      timer = setTimeout(() => {
        timer = undefined;
        if (!doc.hasFocus()) return;
        const active = doc.activeElement;
        if (active && root.contains(active)) return;
        // Not while the focus is somewhere else outside the root, such as a portaled popup.
        if (byPress && (!active || active.contains(root))) {
          // The control of a pressed label (WebKit focuses it no more than a pressed radio), then
          // what was pressed, then what lost the focus: the first of them in the root that takes
          // the focus. A label, a popup or an element with only a role takes no focus itself.
          const heirs = [
            byPress.closest('label')?.control,
            byPress.closest(`${CONTROL_SELECTOR}, [tabindex]`),
            event.target,
          ];
          for (const heir of heirs) {
            if (!(heir instanceof HTMLElement) || !heir.isConnected || !root.contains(heir)) {
              continue;
            }
            if (heir.matches(':disabled')) continue;
            heir.focus({ preventScroll: true });
            if (doc.activeElement && root.contains(doc.activeElement)) return;
          }
          // When none can take the focus (disabled, inert, hidden since the press), the edit would
          // stay open with the focus outside it, and no later `focusout` could end it: it is left.
        }
        onLeaveRef.current();
      }, 0);
    };

    doc.addEventListener('pointerdown', onPress, { capture: true });
    doc.addEventListener('mousedown', onPress, { capture: true });
    doc.addEventListener('focusout', onFocusOut);
    return () => {
      doc.removeEventListener('pointerdown', onPress, { capture: true });
      doc.removeEventListener('mousedown', onPress, { capture: true });
      doc.removeEventListener('focusout', onFocusOut);
      clear();
      if (pressTimer !== undefined) clearTimeout(pressTimer);
    };
  }, [rootRef, enabled]);
}
