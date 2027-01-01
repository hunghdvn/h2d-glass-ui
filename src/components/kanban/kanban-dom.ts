import { CONTROL_SELECTOR } from '../../internal/controls';
import type { NavPoint } from './kanban-nav';

/**
 * Finds the parts of a board in its DOM by their place, never by an id: the columns, their cards
 * and the elements that take the focus. Each step goes from a parent to its own children, so a
 * board drawn inside a card is never taken for this one.
 */

/**
 * The children of `parent` that match `selector`, without what only fades there: the copy of a menu
 * that has closed looks the same.
 */
function childrenOf(parent: Element | null | undefined, selector: string): HTMLElement[] {
  if (!parent) return [];
  return Array.from(parent.children).filter(
    (child): child is HTMLElement =>
      child.matches(selector) && !child.hasAttribute('data-flg-leaving'),
  );
}

/** The sections of the columns and strips of a board, in the order of its columns. */
export function columnSections(root: HTMLElement): HTMLElement[] {
  return childrenOf(childrenOf(root, '.flg-kanban-scroller')[0], '.flg-kanban-column');
}

/** The row of columns of a board: what scrolls sideways. */
export function scrollerOf(root: HTMLElement): HTMLElement | null {
  return childrenOf(root, '.flg-kanban-scroller')[0] ?? null;
}

/** The body of an open column: what scrolls its cards. `null` for a strip. */
export function bodyOf(section: HTMLElement): HTMLElement | null {
  return childrenOf(section, '.flg-kanban-column-body')[0] ?? null;
}

/** The `<li>` of the cards of an open column, in their order; none while it is loading. */
export function cardItems(section: HTMLElement): HTMLElement[] {
  const body = childrenOf(section, '.flg-kanban-column-body')[0];
  return childrenOf(childrenOf(body, 'ol.flg-kanban-cards')[0], 'li.flg-kanban-card');
}

/** The `<li>` of the card at `at` on the board of `root`, if it is drawn. */
export function itemAt(
  root: HTMLElement,
  at: { column: number; card: number },
): HTMLElement | undefined {
  const section = columnSections(root)[at.column];
  return section ? cardItems(section)[at.card] : undefined;
}

/** The list of the cards of an open column; none for a strip. */
export function listOf(section: HTMLElement): HTMLElement | null {
  const body = childrenOf(section, '.flg-kanban-column-body')[0];
  return childrenOf(body, 'ol.flg-kanban-cards')[0] ?? null;
}

/** What an open column with no card shows in the place of them. */
export function emptyCellOf(section: HTMLElement): HTMLElement | null {
  return childrenOf(bodyOf(section), '.flg-kanban-empty')[0] ?? null;
}

/** The slot of a drag at the end of the list of an open column of a movable board. */
export function slotOf(section: HTMLElement): HTMLElement | null {
  const list = childrenOf(childrenOf(section, '.flg-kanban-column-body')[0], 'ol.flg-kanban-cards');
  return childrenOf(list[0], 'li.flg-kanban-slot')[0] ?? null;
}

/** The label of the layer that an open column of a movable board shows when it refuses a card. */
export function refusalLabelOf(section: HTMLElement): HTMLElement | null {
  const layer = childrenOf(section, '.flg-kanban-refusal')[0];
  return childrenOf(layer, '.flg-kanban-refusal-label')[0] ?? null;
}

/**
 * The element of a card that takes the focus: its title when that is a link or a button, else the
 * `<li>` itself when it has `tabindex="0"` (a plain card of a movable board).
 */
export function focusPointOf(item: HTMLElement | null | undefined): HTMLElement | null {
  const head = childrenOf(item, '.flg-kanban-card-head')[0];
  const title = childrenOf(head, '.flg-kanban-card-title')[0];
  if (title && (title.tagName === 'A' || title.tagName === 'BUTTON')) return title;
  return item && item.getAttribute('tabindex') === '0' ? item : null;
}

/** The move handle of a card: the button that is a direct child of its `<li>`. */
export function handleOf(item: HTMLElement): HTMLButtonElement | null {
  const handle = childrenOf(item, 'button.flg-kanban-handle')[0];
  return handle ? (handle as HTMLButtonElement) : null;
}

/**
 * Whether `target` is, or sits in, a control of the app's inside the card `item`: not the card
 * itself, its focus point or its handle, which the board owns.
 */
export function appControlAt(item: HTMLElement, target: Element): boolean {
  const control = target.closest(CONTROL_SELECTOR);
  return (
    control !== null &&
    item.contains(control) &&
    control !== item &&
    control !== focusPointOf(item) &&
    control !== handleOf(item)
  );
}

/** The button of a collapsed column's strip, which opens it. */
export function stripButtonOf(section: HTMLElement): HTMLElement | null {
  const heading = childrenOf(section, '.flg-kanban-strip-heading')[0];
  return childrenOf(heading, 'button.flg-kanban-strip-button')[0] ?? null;
}

/** The collapse button at the head of an open column. */
export function collapseButtonOf(section: HTMLElement): HTMLElement | null {
  const head = childrenOf(section, '.flg-kanban-column-head')[0];
  const row = childrenOf(head, '.flg-kanban-column-row')[0];
  const actions = childrenOf(row, '.flg-kanban-column-actions')[0];
  return childrenOf(actions, '[data-collapse]')[0] ?? null;
}

/**
 * Where `target` is on the board of `root`: the focus point of a card, or the button of a strip.
 * `null` for anything else, a board inside a card included.
 */
export function pointOf(root: HTMLElement, target: EventTarget | null): NavPoint | null {
  if (!(target instanceof HTMLElement)) return null;
  const section = target.closest<HTMLElement>('.flg-kanban-column');
  if (!section) return null;
  const column = columnSections(root).indexOf(section);
  if (column < 0) return null;
  if (target === stripButtonOf(section)) return { column, card: null };
  const item = target.closest<HTMLElement>('li.flg-kanban-card');
  if (!item || focusPointOf(item) !== target) return null;
  const card = cardItems(section).indexOf(item);
  return card < 0 ? null : { column, card };
}

/**
 * The place on the board of `root` of the card that holds `target`: its focus point or anything
 * else in it, a control of the app's. The cards of a board drawn inside a card are passed over for
 * the card of this board around them. `null` outside every card of this board.
 */
export function cardOf(
  root: HTMLElement,
  target: EventTarget | null,
): { column: number; card: number } | null {
  if (!(target instanceof Element)) return null;
  const sections = columnSections(root);
  let item = target.closest<HTMLElement>('li.flg-kanban-card');
  while (item && root.contains(item)) {
    const section = item.closest<HTMLElement>('.flg-kanban-column');
    const column = section ? sections.indexOf(section) : -1;
    const card = section && column >= 0 ? cardItems(section).indexOf(item) : -1;
    if (card >= 0) return { column, card };
    item = item.parentElement?.closest<HTMLElement>('li.flg-kanban-card') ?? null;
  }
  return null;
}

/**
 * The place on the board of `root` of the card whose move handle `target` is, or sits in. `null`
 * for anything else, the handles of a board inside a card included.
 */
export function handleAt(
  root: HTMLElement,
  target: EventTarget | null,
): { column: number; card: number } | null {
  if (!(target instanceof Element)) return null;
  const button = target.closest<HTMLElement>('button.flg-kanban-handle');
  const at = button ? cardOf(root, button) : null;
  if (!button || at === null) return null;
  const item = itemAt(root, at);
  return item && handleOf(item) === button ? at : null;
}

/** The move menu of a movable board: a child of its root. */
export function moveMenuOf(root: HTMLElement): HTMLElement | null {
  return childrenOf(root, '.flg-kanban-menu')[0] ?? null;
}

/**
 * Which button of a column of the board of `root` `target` is: the collapse button of an open
 * column, or the button of a strip. `null` for anything else, the buttons of a board inside a card
 * included.
 */
export function toggleOf(
  root: HTMLElement,
  target: EventTarget | null,
): { column: number; kind: 'collapse' | 'strip' } | null {
  if (!(target instanceof Element)) return null;
  const section = target.closest<HTMLElement>('.flg-kanban-column');
  const column = section ? columnSections(root).indexOf(section) : -1;
  if (!section || column < 0) return null;
  if (target === stripButtonOf(section)) return { column, kind: 'strip' };
  if (target === collapseButtonOf(section)) return { column, kind: 'collapse' };
  return null;
}

/** The element at a place of the board: a card's focus point, or a strip's button. */
export function elementAt(root: HTMLElement, point: NavPoint): HTMLElement | null {
  const section = columnSections(root)[point.column];
  if (!section) return null;
  if (point.card === null) return stripButtonOf(section);
  return focusPointOf(cardItems(section)[point.card]);
}
