import { useId, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, KeyboardEvent, MutableRefObject, RefObject } from 'react';
import { useFloating } from './use-floating';
import { useIsoLayoutEffect } from './use-iso-layout-effect';
import { usePopover } from './use-popover';
import { useTriggerPress } from './use-popover-trigger';
import type { PopoverState } from './use-popover-trigger';

export interface UsePickerDialogOptions {
  popover: PopoverState<HTMLDivElement>; // open, request, report, contentRef, pendingToggle
  frameRef: RefObject<HTMLElement | null>; // the popup opens under it: bottom, start, 6px
  restoreFocusTo: () => HTMLElement | null;
  canOpen: boolean; // false: disabled, read-only, or (DateTimePicker) the zone not known yet
  beforeOpen: () => void; // reads the text that waits (entry.readPending)
  today: { given: string | undefined; read: (() => string) | undefined; key?: string | undefined };
  focusSelector?: string; // default 'button[data-date][tabindex="0"]'
  onShown?: () => boolean; // more to place when it shows; false: tried again when the content comes
}

export interface PickerDialog {
  popupId: string;
  today: string | null; // today.given, else the clock read as it opened
  openPopup: () => void; // canOpen, then beforeOpen, then request(true)
  openKey: (event: KeyboardEvent<HTMLInputElement>) => boolean; // Alt+ArrowDown handled: true
  button: Pick<
    ButtonHTMLAttributes<HTMLButtonElement>,
    | 'aria-haspopup'
    | 'aria-expanded'
    | 'aria-controls'
    | 'onPointerDown'
    | 'onPointerCancel'
    | 'onClick'
  >;
  popup: {
    ref: MutableRefObject<HTMLDivElement | null>;
    popover: 'auto';
    role: 'dialog';
    id: string;
  };
}

/** Alt+ArrowDown, with neither Ctrl nor Meta: the key that opens a picker's popup from its text. */
export function isOpenKey(event: {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): boolean {
  return event.key === 'ArrowDown' && event.altKey && !event.ctrlKey && !event.metaKey;
}

/**
 * The cell a press in the popup landed on, by its `data-date` or `data-month`: `null` for a press
 * outside a cell, and for a cell that cannot be chosen, which is `aria-disabled` (a press on it does
 * nothing).
 */
export function pressedCell(target: EventTarget, attribute: 'date' | 'month'): string | null {
  const cell = (target as Element).closest<HTMLElement>(`button[data-${attribute}]`);
  const found = cell?.dataset[attribute];
  if (!found || cell.getAttribute('aria-disabled') === 'true') return null;
  return found;
}

/**
 * The dialog popup of a picker, the same in each: it opens from its button or on Alt+ArrowDown, under
 * the frame, with today read from the clock as it opens and the focus on the cell that has the tab
 * stop. What goes in it, a press there and the words of the button are the picker's own.
 */
export function usePickerDialog(options: UsePickerDialogOptions): PickerDialog {
  const {
    popover,
    frameRef,
    restoreFocusTo,
    canOpen,
    beforeOpen,
    today: { given, read, key },
    focusSelector = 'button[data-date][tabindex="0"]',
    onShown,
  } = options;
  const { open, request, report, contentRef, pendingToggle } = popover;
  const popupId = useId();

  // A calendar reads the clock for today only after it mounts, which is after the focus should have
  // gone into its grid. An open picker reads the clock first and hands the day down, so that the
  // grid has today on it when the focus goes in.
  const [clock, setClock] = useState<string | null>(null);
  useIsoLayoutEffect(() => {
    if (open && given === undefined && read) setClock(read());
    // `key` is what the clock is read in (the zone of a DateTimePicker): `read` is new every render.
  }, [open, given, key]);
  const today = given ?? clock;

  // The cell that has the tab stop, which is where the focus goes: the chosen one, else today's.
  const focusCell = () => {
    const target = contentRef.current?.querySelector<HTMLElement>(focusSelector);
    target?.focus({ preventScroll: true });
    return target != null;
  };
  // Set when the popup showed before what goes in it was drawn: before a DateTimePicker's zone was
  // known, or (the grid) opened by the parent with no value and no `today` yet. The render that
  // brings them finishes the job.
  //
  // The effect below runs when the popup opens and when the clock or the zone comes, not on every
  // render, so `focusSelector` and `onShown` are read from the render that opened the popup (or that
  // brought the clock or the zone): a later change of either is not seen. The callers pass ones that do
  // not change: DatePicker the default selector, MonthPicker and the DataGrid's range filter a constant
  // selector, DateTimePicker an `onShown` that only places its column.
  const focusWanted = useRef(false);
  const shownWanted = useRef(false);
  useIsoLayoutEffect(() => {
    if (!open) {
      focusWanted.current = false;
      shownWanted.current = false;
      return;
    }
    if (focusWanted.current && focusCell()) focusWanted.current = false;
    if (shownWanted.current && (onShown?.() ?? true)) shownWanted.current = false;
    // What goes in it appears with the clock and the zone; the open state resets the flags.
  }, [open, today, key]);

  // --- Opening: the button, or Alt+ArrowDown. The text that waits is read first (`beforeOpen`), so
  // the popup opens on it. Text that cannot be read is not judged here: the user has not left it.
  const openPopup = () => {
    if (!canOpen) return;
    beforeOpen();
    request(true);
  };
  // A press on the button light-dismisses an open popup before the click arrives: it closes it.
  const press = useTriggerPress(open, (wasOpen) => {
    if (wasOpen) request(false);
    else openPopup();
  });

  // A press on the input while the popup is open light-dismisses it too, and focus goes back to
  // the input, which is `restoreFocusTo`: nothing else to do for it here.
  usePopover(contentRef, {
    open,
    onOpenChange: report,
    pendingToggle,
    restoreFocusTo,
    onShown: () => {
      focusWanted.current = !focusCell();
      shownWanted.current = !(onShown?.() ?? true);
    },
  });
  useFloating({
    open,
    reference: () => frameRef.current,
    floating: contentRef,
    side: 'bottom',
    align: 'start',
    offset: 6,
  });

  return {
    popupId,
    today,
    openPopup,
    openKey: (event) => {
      if (!isOpenKey(event)) return false;
      event.preventDefault();
      if (!open) openPopup();
      return true;
    },
    button: {
      'aria-haspopup': 'dialog',
      'aria-expanded': open,
      'aria-controls': popupId,
      onPointerDown: press.onPointerDown,
      onPointerCancel: press.onPointerCancel,
      onClick: press.onClick,
    },
    popup: { ref: contentRef, popover: 'auto', role: 'dialog', id: popupId },
  };
}
