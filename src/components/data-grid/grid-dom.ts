import type { FocusEvent, KeyboardEvent, MouseEvent } from 'react';
import { POPUP_SELECTOR } from '../../internal/controls';
import { getFocusables } from '../../internal/focus';
import { layoutScale } from '../../internal/layout-scale';
import { restRows } from '../../internal/list-motion';
import { isApplePlatform } from '../../internal/platform';
import type { ActivePlace } from './hooks/grid-place';

/**
 * Where the rows of data are in the DOM. A virtual window draws some of the rows, so the place of a
 * `<tr>` among its siblings is not its place in the list; `aria-rowindex` says it (the heading rows count
 * first, so with one heading row the first row of data is 2, and with a filter row 3), and is there only
 * in a virtual grid. Without it the rows are all drawn, in order, and the place in the DOM is the place in
 * the list.
 */

/** The selector of the table of a grid: a `grid`, or a `treegrid` while the rows are grouped. */
export const GRID_SELECTOR = 'table[role="grid"], table[role="treegrid"]';

/** How many rows the heading has: the titles, and the filter row when the grid has one. */
export function headRowCount(filterRow: boolean): 1 | 2 {
  return filterRow ? 2 : 1;
}

/** The `aria-rowindex` of the first row of data: the heading rows come before it. */
export function firstRowIndex(headRows: number): number {
  return headRows + 1;
}

/**
 * The places of the heading rows count up from the body: -1 is the last heading row (the filter row when
 * there is one, else the titles), -2 the titles when there is a filter row. These two say which is which,
 * so no part takes a place for a title by its sign alone.
 */
export const isTitlePlace = (row: number, headRows: number): boolean => row === -headRows;

/** Whether a place is the filter row of a heading that has one. */
export const isFilterPlace = (row: number, headRows: number): boolean => headRows > 1 && row === -1;

/** The row of the titles: the first row of the heading, which the filter row never is. */
export function titleRow(table: HTMLTableElement | null | undefined): HTMLTableRowElement | null {
  return table?.tHead?.rows[0] ?? null;
}

/** The heading row at a place of the heading (negative, see `isTitlePlace`), `undefined` where there is none. */
export function headRowAt(table: HTMLTableElement, row: number): HTMLTableRowElement | undefined {
  const rows = table.tHead?.rows;
  return rows ? rows[rows.length + row] : undefined;
}

/**
 * What the grid orders itself while a row is edited: the controls of a cell that holds an editor (`data-editor`)
 * and those of the cell of buttons of the row being edited (✓ and ✕, which are in the Tab order after the
 * editors). The release of the controls leaves them as they are, and a press on one of these cells, that is on
 * no control of it, is no press on the row.
 */
export const EDITOR_CONTROLS_SELECTOR = '[data-editor], tr[data-editing] > [data-actions]';

/** Whether a cell holds controls of its own that the grid puts where they are: an editor, or the buttons. */
export const holdsEditing = (cell: Element): boolean =>
  cell.hasAttribute('data-editor') || cell.hasAttribute('data-actions');

/** The four kinds of row the body draws; a spacer, the skeleton rows and the empty row are none. */
export type RowKind = 'data' | 'group' | 'detail' | 'form';

/** Which kind of row a `<tr>` of the body is, said once here; `null` for a row that is none of them. */
export function rowKind(row: HTMLTableRowElement): RowKind | null {
  if (row.classList.contains('flg-data-grid-row')) return 'data';
  if (row.classList.contains('flg-data-grid-group-row')) return 'group';
  if (row.classList.contains('flg-data-grid-detail-row')) return 'detail';
  if (row.classList.contains('flg-data-grid-form-row')) return 'form';
  return null;
}

/**
 * Every row of the list that is drawn, of the three kinds, in order: the rows of the list are these, so
 * the place of a row of the keyboard counts them all. The other rows of the body (the spacers) are not.
 */
export function listRows(table: HTMLTableElement): HTMLTableRowElement[] {
  return Array.from(table.tBodies[0]?.rows ?? []).filter((row) => rowKind(row) !== null);
}

/** The rows of data that are drawn, in order, for what needs those alone (the pitch of a virtual window). */
export function dataRows(table: HTMLTableElement): HTMLTableRowElement[] {
  return Array.from(table.tBodies[0]?.rows ?? []).filter((row) => rowKind(row) === 'data');
}

/**
 * The cells of a row that are the grid's: the cells of its columns, in order, without the filler
 * column, which sits before the right zone when there is one and so is not always the last, and
 * without the indents of the groups, which are columns of the layout and no place of the keyboard
 * (`isPlaceColumn`). The place of a cell in this list is the place of its column; `cellIndex` and
 * `cells[i]` count the filler and the indents too.
 */
export function cellsOf(row: HTMLTableRowElement): HTMLTableCellElement[] {
  return Array.from(row.cells).filter(
    (cell) =>
      !cell.classList.contains('flg-data-grid-filler') &&
      !cell.classList.contains('flg-data-grid-indent'),
  );
}

/** The place in the list of a drawn row, given its place among the drawn rows. */
export function listIndexOf(row: HTMLTableRowElement, drawnIndex: number): number {
  const said = row.getAttribute('aria-rowindex');
  if (said === null) return drawnIndex;
  const headRows = row.closest('table')?.tHead?.rows.length ?? 1;
  return Number(said) - firstRowIndex(headRows);
}

/** The drawn row that is the `index`th of the list, `undefined` when it is not drawn. */
export function rowAt(table: HTMLTableElement, index: number): HTMLTableRowElement | undefined {
  const rows = listRows(table);
  if (!rows[0]?.hasAttribute('aria-rowindex')) return rows[index];
  return rows.find((row) => listIndexOf(row, 0) === index);
}

/** Scrolls the row at `index` of the list into view the least it takes, if it is drawn. */
export function scrollRowIntoView(table: HTMLTableElement | null, index: number): void {
  const row = table ? rowAt(table, index) : undefined;
  // The row's scroll margin keeps it clear of the sticky heading. Not every DOM has the method.
  if (row && typeof row.scrollIntoView === 'function') {
    endSlides(row);
    row.scrollIntoView({ block: 'nearest' });
  }
}

/**
 * What takes the focus of a cell. A cell that holds one simple control gives the focus to it (spec
 * phase 6 §3.6): the box of the column of boxes and the button of the column of the details
 * (`data-service`), and the button of the empty cell of a grid whose filter keeps no row
 * (`data-home="control"`); the other cells have it themselves. A control that cannot have it (it is
 * disabled) leaves it to the cell.
 */
export function homeOf(cell: HTMLElement): HTMLElement {
  // The cell that is edited (`cell` mode) gives the focus to the first control of its editor.
  if (cell.hasAttribute('data-editing')) return getFocusables(cell)[0] ?? cell;
  if (cell.hasAttribute('data-service')) {
    return cell.querySelector<HTMLElement>('input:not(:disabled), button:not(:disabled)') ?? cell;
  }
  if (cell.hasAttribute('data-home')) {
    return cell.querySelector<HTMLElement>('button:not(:disabled)') ?? cell;
  }
  return cell;
}

/** What a popup of the filter opens from: the operator button of a filter cell, a range's field, a funnel. */
export type PopupOpener = 'operator' | 'range' | 'funnel';

/**
 * Where the focus goes when a popup of the filter (the operator menu, the filter popover) closes: the
 * element it opened from while that stands in the document; else the element that stands for it now in the
 * cell of the same column (a cell whose control was swapped has a new operator button, a range field or a
 * funnel); else that cell; else `active`, the grid's active place. `place` is the column's place among the
 * shown ones, `-1` when it is not shown.
 */
export function popupHome(
  table: HTMLTableElement | null,
  place: number,
  opener: PopupOpener,
  from: HTMLElement,
  active: () => HTMLElement | null,
): HTMLElement | null {
  if (from.isConnected) return from;
  const row = table ? (opener === 'funnel' ? titleRow(table) : headRowAt(table, -1)) : null;
  const cell =
    row && place >= 0 && (opener === 'funnel' || row.classList.contains('flg-data-grid-filter-row'))
      ? cellsOf(row)[place]
      : undefined;
  if (!cell) return active();
  const standIn =
    opener === 'funnel'
      ? cell.querySelector<HTMLElement>('button[aria-haspopup="dialog"]')
      : ((opener === 'range'
          ? cell.querySelector<HTMLElement>('[role="combobox"][aria-haspopup="dialog"]')
          : null) ?? cell.querySelector<HTMLElement>('.flg-data-grid-operator'));
  return standIn ?? cell;
}

/**
 * What a cell of the filter row goes into on Enter and F2: its input, or the trigger of its Select; not the
 * button of its operator.
 */
export const FILTER_VALUE_SELECTOR = 'input, [role="combobox"]';

/**
 * The selector of the one cell of an empty grid that is a place of the keyboard, which has a
 * `tabindex`: the filtered one, and one that holds the content of `empty`. The words of a grid with
 * no data have none.
 */
export const EMPTY_PLACE_SELECTOR = '.flg-data-grid-empty-cell[tabindex]';

/**
 * The cell of the body when the grid has no row to show and it is a place: its filter is the reason
 * (it holds the button that clears the filter), or it holds the content of `empty`; `null` for
 * every other grid. It is the place of the keyboard in the body of such a grid, and the only one.
 */
export function emptyPlaceOf(table: HTMLTableElement): HTMLTableCellElement | null {
  return table.tBodies[0]?.querySelector<HTMLTableCellElement>(EMPTY_PLACE_SELECTOR) ?? null;
}

/** The box of a cell of the column of boxes, enabled or not; `null` for any other cell. */
export function boxOf(cell: HTMLTableCellElement): HTMLElement | null {
  return cell.hasAttribute('data-service') ? cell.querySelector<HTMLElement>('input') : null;
}

/**
 * Gives the focus to the home of a cell that is pressed, from the `mousedown` of a press whose
 * default is cancelled (so the browser moves no focus): after a press in the grid the focus is
 * where the active cell is, and the keys go on from there (spec phase 6 §3.6). The cell is in
 * sight, since it was pressed, so nothing scrolls.
 */
export function focusHomeOf(cell: HTMLElement): void {
  homeOf(cell).focus({ preventScroll: true });
}

/**
 * The element of a place in the drawn grid, `null` where there is none (the row is not drawn): the
 * cell of a data row, the `<tr>` itself for a group row, which is one place for all its cells, the one
 * cell of a detail row or of a form row, whatever the column the place remembers, and the cell of the footer at
 * `footerAt`, the place past the last row (`null` when the grid has no footer place).
 */
export function cellAt(
  table: HTMLTableElement,
  place: ActivePlace,
  footerAt: number | null,
): HTMLElement | null {
  if (place.row === footerAt) {
    const footer = table.tFoot?.rows[0];
    return footer ? (cellsOf(footer)[place.column] ?? null) : null;
  }
  const row = place.row < 0 ? headRowAt(table, place.row) : rowAt(table, place.row);
  if (row) {
    const kind = rowKind(row);
    if (kind === 'group') return row;
    if (kind === 'detail') return row.querySelector<HTMLElement>('.flg-data-grid-detail-cell');
    // A form row is one place too: its one cell, whatever the column the place remembers.
    if (kind === 'form') return row.querySelector<HTMLElement>('.flg-data-grid-form-cell');
    return cellsOf(row)[place.column] ?? null;
  }
  // No row drawn at the place 0: the empty cell, when it is a place (`emptyPlaceOf`).
  return place.row === 0 ? emptyPlaceOf(table) : null;
}

/**
 * The cell of this table that holds `target`, which may be a control or anything else in it. A cell
 * of a table inside a cell is not this table's, so the search goes up until it is.
 */
export function ownCell(target: Element, table: HTMLTableElement): HTMLTableCellElement | null {
  for (
    let cell = target.closest('td, th');
    cell;
    cell = cell.parentElement?.closest('td, th') ?? null
  ) {
    if (cell.closest('table') === table) return cell as HTMLTableCellElement;
  }
  return null;
}

/** Whether an event is this grid's own: not from another grid in a cell, nor from a popup. */
export function isOwn(target: EventTarget | null, table: HTMLTableElement): boolean {
  if (!(target instanceof Element) || target.closest(GRID_SELECTOR) !== table) return false;
  // The form of a row is its own: a key or a press in it is the form's, as it is in a popup.
  if (target.closest('.flg-data-grid-form')) return false;
  const popup = target.closest(POPUP_SELECTOR);
  return popup === null || !table.contains(popup);
}

/**
 * Whether a blur of a field of an editor is the focus leaving it for another place, which settles the field. Not when
 * the focus stays in the field's own box or goes to a popup of it (a list, a calendar), and not when the window itself
 * lost the focus (Alt+Tab, another tab, the devtools): the blur has no target then and `document.hasFocus()` is false,
 * and the browser gives the focus back to the editor when the window comes back.
 */
export function leavesField(event: FocusEvent<HTMLElement>): boolean {
  const to = event.relatedTarget;
  if (to === null) return document.hasFocus();
  return !(
    to instanceof Element &&
    (event.currentTarget.contains(to) || to.closest(POPUP_SELECTOR))
  );
}

/**
 * Swallows a held `Enter` in a field of the form or of the popup: a key held down repeats `keydown`, and the repeat
 * would submit the form its first press opened (the implicit submit of an input), or press a button again. A Textarea
 * keeps its new lines. Returns whether it swallowed the key.
 */
export function holdsEnter(event: KeyboardEvent<HTMLElement>): boolean {
  if (event.key !== 'Enter' || !event.repeat || (event.target as Element).closest('textarea')) {
    return false;
  }
  event.preventDefault();
  return true;
}

/**
 * Puts the rows around `element` in their places when they still slide there (`Body`), and those of
 * every grid around that one. The browser scrolls to where a row is drawn, and one that is on its
 * way would be out of sight at the end of it. A row in the hand is dropped between rows that stand.
 */
export function endSlides(element: Element): void {
  for (let at: Element | null = element; at; at = at.parentElement) {
    if (at instanceof HTMLTableElement) restRows(Array.from(at.rows));
  }
}

/**
 * Focuses `element` without the browser scrolling, then scrolls `seen` into view the least it takes:
 * the cell, which is `element` itself unless its box or another control of it has the focus (the row
 * must be in sight, not a box of 16px). The browser's own scroll would leave it under the sticky
 * heading; `scrollIntoView` respects the `scroll-margin-top` a cell of the rows has for it, and a
 * title, which sticks where no padding of the frame is, is scrolled in the frame only sideways while
 * the page around the grid brings it into the window (spec phase 6 §3.6). Never smooth (§3.10).
 */
export function focusInto(element: HTMLElement, seen: HTMLElement): void {
  element.focus({ preventScroll: true });
  if (typeof seen.scrollIntoView !== 'function') return;
  // A group row and a detail cell are as wide as the table: each is scrolled into view vertically only, so a
  // frame scrolled sideways keeps its place.
  const frame =
    seen instanceof HTMLTableRowElement || seen.classList.contains('flg-data-grid-detail-cell')
      ? seen.closest('.flg-data-grid-frame')
      : null;
  const left = frame?.scrollLeft;
  endSlides(seen);
  seen.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (frame && left !== undefined && frame.scrollLeft !== left) frame.scrollLeft = left;
}

/**
 * The `mousedown` of a press on a title or on one of its parts (the title, the sort button, the handle
 * that resizes, the button of the menu): cancelled, so that no text is selected as the pointer goes and
 * the browser focuses no control of the title (which would put the grid in widget mode), and the title
 * takes the focus instead. Only the main button; and a press in a popup that stands inside the title
 * (the grid may itself stand in a dialog or a popover, which hold the title: that one does not count) is
 * the popup's. Never the `pointerdown`, whose cancelling would take the mouse events from what listens
 * for them.
 */
export function pressTitle(event: MouseEvent<HTMLElement>): void {
  if (event.button !== 0) return;
  const title = event.currentTarget.closest('th');
  const target = event.target instanceof Element ? event.target : null;
  const popup = target?.closest(POPUP_SELECTOR);
  if (popup && title?.contains(popup)) return;
  event.preventDefault();
  if (title) focusHomeOf(title);
}

/** Whether a press adds a level to the sort: Shift, or ⌘ on Apple and Ctrl elsewhere. */
export function addsLevel(event: {
  shiftKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
}): boolean {
  return event.shiftKey || (isApplePlatform() ? event.metaKey : event.ctrlKey);
}

/** The attribute of `<html>` that gives the whole page a cursor for as long as a drag is in flight. */
export const DRAG_CURSOR_ATTRIBUTE = 'data-flg-grid-cursor';

/**
 * Gives the whole page a cursor while a drag is in flight, or takes it away (`null`): the pointer is
 * far from the handle that was pressed, and the browser would draw the cursor of what it is over. A
 * mark on `<html>` that the stylesheet reads (`data-grid.css`), so no element's style is touched. It
 * is taken off on every end of the drag: the release, a cancel, Escape, a lost capture and the grid
 * going away in the middle of it.
 */
export function markDragCursor(doc: Document, cursor: 'col-resize' | 'grabbing' | null): void {
  if (cursor === null) doc.documentElement.removeAttribute(DRAG_CURSOR_ATTRIBUTE);
  else doc.documentElement.setAttribute(DRAG_CURSOR_ATTRIBUTE, cursor);
}

// A length of a computed style in pixels, 0 where there is none (jsdom has no stylesheet).
const lengthOf = (value: string): number => Number.parseFloat(value) || 0;

/**
 * The boxes of what is in `cell`, as a `Range` gives them, without the popovers in it: an open one,
 * and the copy of one that has just closed (internal/leaving.ts), float over the page.
 */
function boxesIn(cell: Element): DOMRect[] {
  const range = document.createRange();
  if (!cell.querySelector('[popover]')) {
    range.selectNodeContents(cell);
    return [range.getBoundingClientRect()];
  }
  // As a `Range` does: the boxes of the children alone, since a box further in may be cut off, and all
  // the text, however deep.
  const boxes = Array.from(cell.children)
    .filter((child) => !child.matches('[popover]'))
    .map((child) => child.getBoundingClientRect());
  const texts = document.createTreeWalker(
    cell,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) => {
      if (!(node instanceof Element)) return NodeFilter.FILTER_ACCEPT;
      return node.matches('[popover]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
    },
  );
  while (texts.nextNode()) {
    range.selectNode(texts.currentNode);
    boxes.push(range.getBoundingClientRect());
  }
  return boxes;
}

/**
 * What a cell needs to show everything in it: the width of its content and what it has beyond that
 * (padding and borders). The content is measured with a `Range`, which gives the width of the text and
 * of the boxes in it even where the cell cuts them off with an ellipsis, and scaled back by how much a
 * transform makes the cell's box differ from its layout size, so a grid in a panel that scales in
 * does not measure the scale. Nothing is changed in the DOM, so no layout changes and nothing scrolls.
 */
function widthOfCell(cell: HTMLTableCellElement): number {
  // What is not drawn has a box of no size, in the corner of the page.
  const boxes = boxesIn(cell).filter((box) => box.width > 0);
  const left = Math.min(...boxes.map((box) => box.left));
  const right = Math.max(...boxes.map((box) => box.right));
  const content = boxes.length > 0 ? (right - left) * layoutScale(cell) : 0;
  const style = getComputedStyle(cell);
  const beyond =
    lengthOf(style.paddingLeft) +
    lengthOf(style.paddingRight) +
    (cell.offsetWidth - cell.clientWidth);
  return content + beyond;
}

/**
 * What a title needs to show its words whole: the room its content takes, which is the sum of its
 * parts and the gaps between them, plus the part of each title text that is cut off (its
 * `scrollWidth` beyond its `clientWidth`), plus what the cell has around the content. Read from sizes
 * in layout pixels, which a transform does not change.
 */
function widthOfTitle(title: HTMLTableCellElement): number {
  const content = title.querySelector<HTMLElement>('.flg-data-grid-head-content');
  if (!content) return widthOfCell(title);
  const parts = Array.from(content.children, (part) => (part as HTMLElement).offsetWidth);
  const gap = lengthOf(getComputedStyle(content).columnGap);
  const cut = Array.from(
    content.querySelectorAll<HTMLElement>('.flg-data-grid-head-title'),
    (text) => Math.max(0, text.scrollWidth - text.clientWidth),
  );
  const natural =
    parts.reduce((sum, part) => sum + part, 0) +
    gap * Math.max(0, parts.length - 1) +
    cut.reduce((sum, part) => sum + part, 0);
  return natural + (title.offsetWidth - content.offsetWidth);
}

/**
 * What the column at `index` (among the cells of a row, the filler column not counted) needs to show
 * everything in it: one measure for its title and one for each of its cells that is drawn (a virtual
 * grid draws a window, a grid with no rows none). `autoFitWidth` takes the greatest.
 */
export function measureColumn(table: HTMLTableElement, index: number): number[] {
  const measures: number[] = [];
  const titles = titleRow(table);
  const title = titles ? cellsOf(titles)[index] : undefined;
  if (title) measures.push(widthOfTitle(title));
  for (const row of dataRows(table)) {
    const cell = cellsOf(row)[index];
    if (cell) measures.push(widthOfCell(cell));
  }
  return measures;
}

/**
 * Places a line of the grid, the drop line of a drag or the guide of a resize: it is in
 * `.flg-data-grid-main` (its parent), as the loading layer is, and not in the frame, whose content it
 * would scroll with. Positions are client pixels, written in layout pixels, scaled back by the one the
 * grid is drawn at, so a grid in a panel that scales in measures right (the frame's scrollbar is no part
 * of what it shows).
 *
 * A vertical line (`axis` `'x'`, the default) has its middle at `at`, is `thickness` wide and runs from
 * `start` to the bottom of what the frame shows; it says whether `at` is within what the frame shows
 * sideways. A horizontal line (`'y'`) has its middle at `at`, is `thickness` high and runs from `start` to
 * the right edge of what the frame shows; it says whether `at` is within what the frame shows vertically.
 */
export function placeLine(
  line: HTMLElement,
  frame: HTMLElement,
  at: number,
  start: number,
  thickness: number,
  axis: 'x' | 'y' = 'x',
): boolean {
  const main = line.parentElement;
  if (!main) return false;
  const box = main.getBoundingClientRect();
  const scale = layoutScale(main, box.width);
  const area = frame.getBoundingClientRect();
  const left = area.left + frame.clientLeft;
  const top = area.top + frame.clientTop;
  if (axis === 'y') {
    const right = left + frame.clientWidth;
    line.style.left = `${(start - box.left) * scale}px`;
    line.style.top = `${(at - box.top) * scale - thickness / 2}px`;
    line.style.width = `${Math.max(0, (right - start) * scale)}px`;
    return at >= top && at <= top + frame.clientHeight;
  }
  const bottom = top + frame.clientHeight;
  line.style.left = `${(at - box.left) * scale - thickness / 2}px`;
  line.style.top = `${(start - box.top) * scale}px`;
  line.style.height = `${Math.max(0, (bottom - start) * scale)}px`;
  return at >= left && at <= left + frame.clientWidth;
}

/**
 * The part of `left`..`right` (client x) that the middle of a grid shows: what is left between the
 * pinned zones, whose edge titles in the heading `row` cover the ends. A column of the middle reads
 * it for where a drop can go and for where a drag or a resize scrolls the frame (spec phase 6 §3.8).
 */
export function middleSpan(
  row: HTMLTableRowElement | null | undefined,
  left: number,
  right: number,
): { left: number; right: number } {
  const start = row?.querySelector('[data-pinned="left"][data-pin-edge]');
  const end = row?.querySelector('[data-pinned="right"][data-pin-edge]');
  return {
    left: start ? Math.max(left, start.getBoundingClientRect().right) : left,
    right: end ? Math.min(right, end.getBoundingClientRect().left) : right,
  };
}

/**
 * The box a drag or a resize of a column of the middle scrolls the frame from: the frame's, less
 * the pinned zones, so its zones of 40px are over the columns the drag works on and not under one.
 */
export function middleArea(
  frame: HTMLElement,
  table: HTMLTableElement | null,
): { left: number; right: number; top: number; bottom: number } {
  const box = frame.getBoundingClientRect();
  const span = middleSpan(titleRow(table), box.left, box.right);
  return { left: span.left, right: span.right, top: box.top, bottom: box.bottom };
}

/** The chips of the group panel, which a drag over it measures to say where a level would go. */
export const GROUP_CHIP_SELECTOR = '.flg-data-grid-group-chip';

/** The client x of the middle of each chip of the group panel, in order. */
export function chipCenters(panel: HTMLElement): number[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(GROUP_CHIP_SELECTOR), (chip) => {
    const box = chip.getBoundingClientRect();
    return box.left + box.width / 2;
  });
}

/**
 * Whether a point is over the band of the heading: from the top of the frame, its border included, to the
 * bottom of the row of the titles, and across the frame. A chip of the group panel dropped here ungroups.
 */
export function overHeading(
  frame: HTMLElement | null | undefined,
  table: HTMLTableElement | null | undefined,
  x: number,
  y: number,
): boolean {
  const row = titleRow(table);
  if (!frame || !row) return false;
  const box = frame.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= row.getBoundingClientRect().bottom;
}

/**
 * The data rows that are drawn, measured for a drop of a row: each with the key `keyOf` gives for its place
 * in the list (`undefined` leaves the row out), its top, its middle and its bottom in client pixels, the
 * bottom being the detail row's while the row has one open under it. A virtual grid has drawn only its
 * window, so a row that left it is no target.
 */
export function rowBlocks<K>(
  table: HTMLTableElement,
  keyOf: (index: number) => K | undefined,
): { key: K; top: number; middle: number; bottom: number }[] {
  const drawn = listRows(table);
  const blocks: { key: K; top: number; middle: number; bottom: number }[] = [];
  drawn.forEach((row, at) => {
    if (rowKind(row) !== 'data') return;
    const key = keyOf(listIndexOf(row, at));
    if (key === undefined) return;
    const box = row.getBoundingClientRect();
    const next = drawn[at + 1];
    const bottom =
      next && rowKind(next) === 'detail' ? next.getBoundingClientRect().bottom : box.bottom;
    blocks.push({ key, top: box.top, middle: box.top + box.height / 2, bottom });
  });
  return blocks;
}
