import {
  bodyOf,
  cardItems,
  columnSections,
  itemAt,
  refusalLabelOf,
  scrollerOf,
  slotOf,
} from './kanban-dom';
import { measureBoard, shiftsFor, slotTop, targetAt } from './kanban-drop';
import type { DropLayout, DropScroll, DropTarget } from './kanban-drop';
import { placeOfCard } from './kanban-move';
import type { Ask, CardAt } from './kanban-move';
import type { Board } from './kanban-structure';
import type { KanbanLabels } from './labels';
import type { KanbanKey } from './types';

/**
 * The DOM side of the drag of a card (spec §3.4): what a measure reads, the floating copy, and
 * what a target writes and every end takes off. No React: `use-kanban-drag.ts` owns when.
 */

/** The attribute of `<html>` that gives the whole page the cursor of a drag. */
export const CURSOR = 'data-flg-kanban-cursor';
const SHIFT = '--flg-kanban-shift';
const HEAD_HEIGHT = '--flg-kanban-head-height';
/**
 * What the copy of a card keeps of no element: no id, no stop for Tab, nothing it names, and no
 * `name` or `form` of a control, so that no radio of the copy joins a group of the page (a checked
 * one put on the page would uncheck the card's own).
 */
const STRIPPED = [
  'id',
  'tabindex',
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-expanded',
  'name',
  'form',
];

/** The board as one measure read it (spec §3.4 "Đo"). */
export interface Measure {
  /** The board the DOM that was read was rendered from. */
  board: Board;
  /** The place of the dragged card on it. */
  at: CardAt;
  layout: DropLayout;
  /** The box of the root at the measure: how far the board has moved since is `dx`, `dy`. */
  origin: { left: number; top: number };
  scroll: DropScroll;
  scroller: HTMLElement;
  sections: HTMLElement[];
  /** The body of each column; `null` for a strip. */
  bodies: Array<HTMLElement | null>;
  /** The `<li>` of each card of each column, in the order of the layout. */
  items: HTMLElement[][];
  /** The `<li>` of the dragged card. */
  source: HTMLElement;
  /** The columns that refuse the card, with the reason (`''` for none of the app's). */
  refused: Map<number, string>;
  refusing: ReadonlySet<number>;
}

/** A drag from the threshold to its end. */
export interface Session extends Measure {
  /** The dragged card, found again by this after the app changed the layout. */
  key: KanbanKey;
  root: HTMLElement;
  doc: Document;
  popover: HTMLElement;
  /** The copy of the card in the popover: a still picture of it at the start. */
  clone: HTMLElement;
  /** Where the pointer holds the card from its top left corner, as at the start. */
  grab: { x: number; y: number };
  /** `canMove`'s answers by the key of the column: each column is asked once. */
  answers: Map<KanbanKey, true | string>;
  /** The pointer's last place. */
  x: number;
  y: number;
  /** The target drawn now; nothing is drawn after a measure, until the next look. */
  target: DropTarget | null;
  drawn: boolean;
  /** What the drag wrote, so that every end takes it off. */
  shifted: Map<HTMLElement, number>;
  slot: HTMLElement | null;
  lit: HTMLElement | null;
  labelled: HTMLElement[];
  /** A measure that waits for the next frame. */
  frame: number | null;
  onScroll: () => void;
}

/** The `<li>` of the card at `at` on `board`, or nothing when its column does not draw it. */
export function drawnItem(root: HTMLElement, board: Board, at: CardAt): HTMLElement | undefined {
  const column = board.columns[at.column];
  return column && !column.collapsed && !column.loading ? itemAt(root, at) : undefined;
}

/** Whether the card with the key `key` can be dragged on `board`, and where it is. */
export function placeToDrag(root: HTMLElement, board: Board, key: KanbanKey): CardAt | null {
  const at = board.movable ? placeOfCard(board, key) : null;
  const card = at && board.columns[at.column]!.cards[at.card]!;
  return at && card?.movable && drawnItem(root, board, at) ? at : null;
}

/**
 * Reads the board of `root`, rendered from `board`, with the card at `at` dragged and held at
 * `grab`. Each column but the card's own says whether it takes the card: from `answers` when it
 * was asked before, else from `ask` (once, kept in `answers`); a duplicate column never takes it
 * and is never asked. The only layout reads of a drag but the box of the root after a scroll.
 */
export function measure(
  root: HTMLElement,
  board: Board,
  at: CardAt,
  grab: { x: number; y: number },
  answers: Map<KanbanKey, true | string>,
  ask: Ask,
): Measure | null {
  const source = drawnItem(root, board, at);
  const scroller = scrollerOf(root);
  if (!source || !scroller) return null;
  const layout = measureBoard(root, board, at, grab);
  const { left, top } = root.getBoundingClientRect();
  const sections = columnSections(root);
  const from = board.columns[at.column]!;
  const card = from.cards[at.card]!;
  const refused = new Map<number, string>();
  board.columns.forEach((column, index) => {
    if (index === at.column) return;
    let answer: true | string = '';
    if (!column.duplicate) {
      answer = answers.get(column.key) ?? ask(card, from, column);
      answers.set(column.key, answer);
    }
    if (answer !== true) refused.set(index, answer);
  });
  return {
    board,
    at,
    layout,
    origin: { left, top },
    scroll: {
      scrollLeft: layout.scrollLeft,
      scrollTops: layout.columns.map((column) => column.scrollTop),
      dx: 0,
      dy: 0,
    },
    scroller,
    sections,
    bodies: layout.columns.map((column, i) =>
      column.kind === 'strip' ? null : bodyOf(sections[i]!),
    ),
    items: layout.columns.map((column, i) =>
      column.kind === 'open' ? cardItems(sections[i]!) : [],
    ),
    source,
    refused,
    refusing: new Set(refused.keys()),
  };
}

/** The copy of a card that floats under the pointer (Claude chốt 10). */
export function copyOf(item: HTMLElement, width: number): HTMLElement {
  const clone = item.cloneNode(true) as HTMLElement;
  for (const element of [clone, ...Array.from(clone.querySelectorAll('*'))]) {
    for (const name of STRIPPED) element.removeAttribute(name);
  }
  clone.style.removeProperty(SHIFT);
  clone.setAttribute('data-floating', '');
  clone.style.width = `${width}px`;
  return clone;
}

export function show(popover: HTMLElement): void {
  if (typeof popover.showPopover !== 'function') return;
  try {
    popover.showPopover();
  } catch {
    // Not connected, or open already: it is a plain box on the page then.
  }
}

function hide(popover: HTMLElement): void {
  if (typeof popover.hidePopover !== 'function') return;
  try {
    popover.hidePopover();
  } catch {
    // Gone with its board, or closed already.
  }
}

/** Takes the reasons of the refusing columns off their layers. */
function unlabel(s: Session): void {
  for (const section of s.labelled) {
    section.style.removeProperty(HEAD_HEIGHT);
    refusalLabelOf(section)?.removeAttribute('data-reason');
  }
  s.labelled = [];
}

/**
 * Writes the reason of each open column that refuses the card on its layer, and where the layer
 * starts (below the head of the column), once per measure: the layer shows when the column is the
 * target, by CSS.
 */
export function label(s: Session, labels: KanbanLabels): void {
  unlabel(s);
  for (const [index, reason] of s.refused) {
    const section = s.sections[index]!;
    const layer = s.layout.columns[index]!.kind === 'strip' ? null : refusalLabelOf(section);
    if (!layer) continue;
    layer.setAttribute('data-reason', reason || labels.cannotDrop);
    section.style.setProperty(HEAD_HEIGHT, `${s.layout.columns[index]!.headHeight}px`);
    s.labelled.push(section);
  }
}

function clearSlot(slot: HTMLElement): void {
  slot.removeAttribute('data-active');
  slot.style.removeProperty('top');
  slot.style.removeProperty('height');
}

const sameTarget = (a: DropTarget | null, b: DropTarget | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.kind === b.kind &&
    a.column === b.column &&
    (a.kind !== 'slot' || a.index === (b as typeof a).index));

/**
 * Draws `target` by writing to the DOM alone (spec §3.4 "Vẽ một đích", §3.12): the shift of each
 * card whose shift changes, the slot, the column that is the target, the cursor of the page. With
 * no target, or one that refuses, the slot is back at the card's old place and no card moves.
 */
function draw(s: Session, target: DropTarget | null): void {
  const { layout } = s;
  const { from } = layout;
  const next = new Map<HTMLElement, number>();
  shiftsFor(layout, target).forEach((column, c) => {
    column.forEach((shift, i) => {
      const item = s.items[c]?.[i];
      if (item && shift !== 0) next.set(item, shift);
    });
  });
  for (const [item, shift] of next) {
    if (s.shifted.get(item) !== shift) item.style.setProperty(SHIFT, `${shift}px`);
  }
  for (const item of s.shifted.keys()) {
    if (!next.has(item)) item.style.removeProperty(SHIFT);
  }
  s.shifted = next;

  const place =
    target === null || target.kind === 'refused'
      ? { column: from.column, index: from.card }
      : target.kind === 'slot'
        ? target
        : null;
  const slot = place ? slotOf(s.sections[place.column]!) : null;
  if (s.slot && s.slot !== slot) clearSlot(s.slot);
  if (slot && place) {
    const own = place.column === from.column;
    const top = slotTop(
      layout.columns[place.column]!,
      place.index,
      own ? { card: from.card, height: from.height } : null,
    );
    slot.setAttribute('data-active', '');
    slot.style.top = `${top}px`;
    slot.style.height = `${from.height}px`;
  }
  s.slot = slot;

  const lit = target ? s.sections[target.column]! : null;
  if (s.lit && s.lit !== lit) s.lit.removeAttribute('data-drop');
  if (lit && target)
    lit.setAttribute('data-drop', target.kind === 'refused' ? 'refused' : 'target');
  s.lit = lit;
  s.doc.documentElement.setAttribute(
    CURSOR,
    target?.kind === 'refused' ? 'not-allowed' : 'grabbing',
  );
}

/** Works out the target at the pointer's last place, and draws it when it changed. */
export function aim(s: Session): void {
  const target = targetAt(s.board, s.layout, s.scroll, s.x, s.y, s.target, s.refusing);
  if (s.drawn && sameTarget(target, s.target)) return;
  s.target = target;
  s.drawn = true;
  draw(s, target);
}

/**
 * Takes off everything a drag set: the shifts, the slot, the lit column, the reasons, the source's
 * mark, the cursor of the page, the scroll listener, a measure that waits, the floating card. The
 * card flies back to its place in Task 12; until then the floating card goes at once.
 */
export function teardown(s: Session): void {
  if (s.frame !== null) cancelAnimationFrame(s.frame);
  s.frame = null;
  s.doc.removeEventListener('scroll', s.onScroll, true);
  for (const item of s.shifted.keys()) item.style.removeProperty(SHIFT);
  s.shifted.clear();
  if (s.slot) clearSlot(s.slot);
  s.slot = null;
  s.lit?.removeAttribute('data-drop');
  s.lit = null;
  unlabel(s);
  s.source.removeAttribute('data-dragging-source');
  s.doc.documentElement.removeAttribute(CURSOR);
  s.popover.replaceChildren();
  hide(s.popover);
}
