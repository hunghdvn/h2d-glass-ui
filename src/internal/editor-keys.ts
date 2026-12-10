import { POPUP_SELECTOR } from './controls';

/**
 * Whether `target` is in a control of the editor whose popup is open (`aria-expanded="true"`). Only
 * one inside `root` counts: an expanded element around the whole editor (a tree item, an expanded
 * row) is not a popup of it.
 */
export function inOpenControl(target: Element, root: Element): boolean {
  const open = target.closest('[aria-expanded="true"]');
  return open !== null && root.contains(open);
}

/**
 * The control of an editor a bare `Enter` is not a save from: a button that is not the trigger of a
 * Select or a Combobox (the calendar of a DatePicker, ✓ and ✕, the steppers of a NumberInput:
 * `Enter` presses them), a Textarea (a new line), and any control in `root` whose popup is open
 * (`Enter` chooses in it).
 */
export function savesOnEnter(target: Element, root: Element): boolean {
  if (target.closest('textarea')) return false;
  if (inOpenControl(target, root)) return false;
  return target.tagName !== 'BUTTON' || target.getAttribute('role') === 'combobox';
}

/**
 * Whether an `Esc` belongs to the editor rather than cancelling the edit: it closes the popup of a
 * control in `root` that is open, or one that sits inside the editor (a popover, a nested dialog).
 * The next `Esc` cancels.
 */
export function escapeIsEditors(target: Element, root: Element): boolean {
  if (inOpenControl(target, root)) return true;
  const popup = target.closest(POPUP_SELECTOR);
  return popup !== null && root.contains(popup);
}
