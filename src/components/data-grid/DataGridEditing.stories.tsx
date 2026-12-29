import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';
import { noTitleIsCut } from '../../../.storybook/data-grid-orders';
import { realUserEvent } from '../../../.storybook/real-input';
import { withViewport } from '../../../.storybook/viewport';
import { Avatar } from '../avatar/Avatar';
import { Badge } from '../badge/Badge';
import { Card } from '../card/Card';
import { Select, SelectItem } from '../select/Select';
import { DataGrid } from './DataGrid';
import type { DataGridColumn, DataGridHandle, DataGridProps } from './index';

/**
 * The orders of E2 (spec phase 6 §4.3 E2, mockup question E): the rows DH-1026 to DH-1030 that the mockup draws,
 * with a status, an assignee, a channel and a note. The names, dates and figures are the mockup's; the words of
 * the grid and the captions are English.
 */
interface EditOrder {
  id: string;
  customer: string;
  assignee: string;
  date: string;
  status: 'new' | 'processing' | 'delivered' | 'cancelled';
  channel: string;
  qty: number;
  total: number;
  paid: boolean;
  note: string;
}

const EDIT_ORDERS: readonly EditOrder[] = [
  {
    id: 'DH-1030',
    customer: 'Quán Cà phê Mộc',
    assignee: 'lan',
    date: '2026-11-07',
    status: 'delivered',
    channel: 'Phone',
    qty: 15,
    total: 17800000,
    paid: true,
    note: 'Giao buổi sáng',
  },
  {
    id: 'DH-1029',
    customer: 'Trần Minh Anh',
    assignee: 'huy',
    date: '2026-11-06',
    status: 'processing',
    channel: 'Website',
    qty: 4,
    total: 5200000,
    paid: false,
    note: '',
  },
  {
    id: 'DH-1028',
    customer: 'Công ty Bình Minh',
    assignee: 'lan',
    date: '2026-11-05',
    status: 'processing',
    channel: 'Store',
    qty: 9,
    total: 8750000,
    paid: false,
    note: 'Xuất hoá đơn VAT',
  },
  {
    id: 'DH-1027',
    customer: 'Tiệm Hoa Sen',
    assignee: 'huy',
    date: '2026-11-04',
    status: 'delivered',
    channel: 'Store',
    qty: 10,
    total: 12000000,
    paid: true,
    note: '',
  },
  {
    id: 'DH-1026',
    customer: 'Nguyễn Thị Hà',
    assignee: 'lan',
    date: '2026-11-03',
    status: 'cancelled',
    channel: 'Website',
    qty: 1,
    total: 890000,
    paid: false,
    note: 'Khách huỷ',
  },
];

const STATUS_ITEMS = [
  { value: 'new', text: 'New' },
  { value: 'processing', text: 'Processing' },
  { value: 'delivered', text: 'Delivered' },
  { value: 'cancelled', text: 'Cancelled' },
];

const EDIT_COLUMNS: DataGridColumn<EditOrder>[] = [
  { field: 'id', caption: 'Order', rowHeader: true, width: 110, allowEditing: false },
  { field: 'customer', caption: 'Customer', width: 200 },
  {
    field: 'status',
    caption: 'Status',
    width: 150,
    lookup: { items: STATUS_ITEMS, valueField: 'value', displayField: 'text' },
  },
  { field: 'qty', caption: 'Qty', dataType: 'number', width: 130 },
  { field: 'date', caption: 'Order date', dataType: 'date', width: 170 },
  { field: 'paid', caption: 'Paid', dataType: 'boolean', width: 80 },
  {
    field: 'total',
    caption: 'Total',
    dataType: 'number',
    width: 140,
    allowEditing: false,
    format: { style: 'currency', currency: 'VND', maximumFractionDigits: 0 },
  },
];

const meta = {
  title: 'Components/DataGrid/Editing',
  component: DataGrid,
  args: {
    data: EDIT_ORDERS,
    rowKey: 'id',
    columns: EDIT_COLUMNS,
    'aria-label': 'Orders',
    locale: 'en-US',
    paging: false,
    editing: { mode: 'row' },
  },
  parameters: {
    a11y: {
      config: {
        rules: [{ id: 'region', enabled: false }],
      },
    },
  },
} satisfies Meta<DataGridProps<EditOrder>>;

export default meta;
type Story = StoryObj<DataGridProps<EditOrder>>;

/**
 * How long a story waits for the grid to show what a key or a press asked of it: the state changes in the
 * press, and the commit and the focus it gives come in the engine's next rendering update, which Linux WebKit on
 * x86 (CI) delivers late. `waitFor` waits one second by default; a late update came within five. Each message
 * says what was missing, so a late update can be told from one that never came.
 */
const RENDER_UPDATE = { timeout: 5000 };
/** And the listbox of a Select and the calendar of a DatePicker, which fade in (up to ten seconds on that WebKit). */
const POPUP_SHOWN = { timeout: 10000 };
/** And the scroll event of a frame set sideways, which that WebKit delivers late as well (up to five seconds). */
const SCROLL_EVENT = { timeout: 5000 };

const tableOf = (root: HTMLElement) =>
  root.querySelector<HTMLTableElement>('table[role="grid"], table[role="treegrid"]')!;
const rowOf = (root: HTMLElement, order: string) =>
  Array.from(tableOf(root).tBodies[0]!.rows).find((row) => row.textContent?.includes(order))!;
/** The cell of a row under the title of a column. */
const cellOf = (root: HTMLElement, order: string, caption: string): HTMLElement => {
  const heads = Array.from(tableOf(root).tHead!.rows[0]!.cells).filter(
    (cell) => !cell.classList.contains('flg-data-grid-filler'),
  );
  const at = heads.findIndex((head) => head.textContent?.trim() === caption);
  return Array.from(rowOf(root, order).cells).filter(
    (cell) => !cell.classList.contains('flg-data-grid-filler'),
  )[at] as HTMLElement;
};
const editButton = (root: HTMLElement, order: string) =>
  root.querySelector<HTMLElement>(`button[aria-label="Edit ${order}"]`)!;
const editedRow = (root: HTMLElement) =>
  tableOf(root).querySelector<HTMLTableRowElement>('tr[data-editing]');
const editorOf = (root: HTMLElement, caption: string) =>
  editedRow(root)!.querySelector<HTMLElement>(`[aria-label="${caption}"]`)!;
const active = () => document.activeElement as HTMLElement;
const nameOf = (element: Element) => element.getAttribute('aria-label') ?? element.tagName;

/**
 * Editing a row with real keys (spec phase 6 §3.6, §6.3 "Năm chế độ"): `Enter` on a cell starts the edit in the
 * editor of that column; `Tab` goes through the editors, then ✓ and ✕, then out of the grid; `Shift+Tab` comes
 * back; `Enter` in an editor saves and the focus is on that cell; `Esc` gives the edit up and the focus is on the
 * cell, never on the page. What a key burst does is not counted: the story asserts what it ends in.
 */
export const RowEditKeys: Story = {
  tags: ['no-visual'],
  args: { onSaving: fn() },
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const table = tableOf(root);
    // The row height of the grid with its buttons: 45px, the height of E2's rows that hold a button.
    await expect(rowOf(root, 'DH-1028').offsetHeight).toBe(45);

    // `Enter` on the Customer cell starts the edit, in the editor of that column.
    await real.click(cellOf(root, 'DH-1028', 'Customer'));
    await real.keyboard('{Enter}');
    await waitFor(
      () => expect(editorOf(root, 'Customer'), 'the customer editor has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );
    await expect(editedRow(root)).toBe(rowOf(root, 'DH-1028'));
    await expect(rowOf(root, 'DH-1030').hasAttribute('data-editing')).toBe(false);
    await real.fill(editorOf(root, 'Customer'), 'Nguyễn Văn Hoa');
    await expect((editorOf(root, 'Customer') as HTMLInputElement).value).toBe('Nguyễn Văn Hoa');

    // `Tab` visits the editors in order, then ✓ and ✕, then leaves the grid.
    const seen: string[] = [];
    for (let tabs = 0; tabs < 7 && table.contains(active()); tabs += 1) {
      await real.tab();
      if (table.contains(active())) seen.push(nameOf(active()));
    }
    await expect(seen).toEqual([
      'Status',
      'Qty',
      'Order date',
      'Choose date',
      'Paid',
      'Save DH-1028',
      'Cancel editing DH-1028',
    ]);
    await real.tab();
    await waitFor(
      () => expect(table.contains(active()), 'the focus left the grid').toBe(false),
      RENDER_UPDATE,
    );
    // The row stays being edited.
    await expect(editedRow(root)).toBe(rowOf(root, 'DH-1028'));
    // The focus goes back to ✕ (where the page puts it again is the engine's), and `Shift+Tab` goes on to ✓ and the
    // editors in the opposite order.
    editedRow(root)!.querySelector<HTMLElement>('[aria-label="Cancel editing DH-1028"]')!.focus();
    const back: string[] = [];
    for (let tabs = 0; tabs < 7; tabs += 1) {
      await real.tab({ shift: true });
      back.push(nameOf(active()));
    }
    await expect(back).toEqual([
      'Save DH-1028',
      'Paid',
      'Choose date',
      'Order date',
      'Qty',
      'Status',
      'Customer',
    ]);

    // `Enter` in an editor saves: one call, the changed field only, and the focus is on the cell.
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editedRow(root), 'the edit ended').toBeNull(), RENDER_UPDATE);
    await expect(saved).toHaveBeenCalledTimes(1);
    const [changes] = saved.mock.calls[0] as [{ type: string; key: string; data: object }[]];
    await expect(changes).toHaveLength(1);
    await expect(changes[0]).toMatchObject({
      type: 'update',
      key: 'DH-1028',
      data: { customer: 'Nguyễn Văn Hoa' },
    });
    await expect(Object.keys(changes[0]!.data)).toEqual(['customer']);
    await expect(active()).toBe(cellOf(root, 'DH-1028', 'Customer'));

    // `Esc` gives the edit up: the value goes back and the focus is on the cell.
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await real.fill(editorOf(root, 'Customer'), 'Khác');
    await real.keyboard('{Escape}');
    await waitFor(() => expect(editedRow(root), 'the edit ended').toBeNull(), RENDER_UPDATE);
    await expect(active()).toBe(cellOf(root, 'DH-1028', 'Customer'));
    await expect(saved).toHaveBeenCalledTimes(1);
    await expect(cellOf(root, 'DH-1028', 'Customer').textContent).toBe('Công ty Bình Minh');

    // The button starts an edit too, on the first editor; ✕ gives it up and the focus is on its cell.
    await real.click(editButton(root, 'DH-1029'));
    await waitFor(() => expect(editorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await real.click(
      root.querySelector<HTMLElement>('button[aria-label="Cancel editing DH-1029"]')!,
    );
    await waitFor(() => expect(editedRow(root)).toBeNull(), RENDER_UPDATE);
    await expect(table.contains(active()) && active() !== document.body).toBe(true);
  },
};

/**
 * The popups of the editors take the first `Esc` (spec phase 6 §6.3): with the listbox of the Select open `Esc`
 * closes it and the row is still being edited; the second `Esc` gives the edit up. The same with the calendar of
 * the DatePicker.
 */
export const RowEditPopups: Story = {
  tags: ['no-visual'],
  args: { onSaving: fn() },
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const open = (trigger: HTMLElement) =>
      document.querySelector<HTMLElement>(`#${trigger.getAttribute('aria-controls')}`);

    await real.click(editButton(root, 'DH-1028'));
    await waitFor(() => expect(editorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    // The pointer rests on the button of the press, where ✓ and ✕ are now: a tooltip that it opens takes the first
    // `Esc` (it is dismissed first), so the pointer is taken off the grid.
    await real.unhover(root);

    // The Select: opened with a key (Enter would save, as it does in any editor), closed by the first Esc.
    await real.tab();
    const status = editorOf(root, 'Status');
    await expect(status).toHaveFocus();
    await real.keyboard('{ArrowDown}');
    await waitFor(
      () => expect(status.getAttribute('aria-expanded'), 'the listbox is open').toBe('true'),
      POPUP_SHOWN,
    );
    await expect(open(status)?.matches(':popover-open')).toBe(true);
    await real.keyboard('{Escape}');
    await waitFor(
      () => expect(status.getAttribute('aria-expanded'), 'the listbox is closed').toBe('false'),
      POPUP_SHOWN,
    );
    await expect(editedRow(root), 'the first Esc only closed the listbox').not.toBeNull();
    await expect(status).toHaveFocus();

    // The DatePicker: its calendar is opened by its button, and closed by the first Esc.
    const calendar = editedRow(root)!.querySelector<HTMLElement>('[aria-label="Choose date"]')!;
    await real.click(calendar);
    await waitFor(
      () => expect(calendar.getAttribute('aria-expanded'), 'the calendar is open').toBe('true'),
      POPUP_SHOWN,
    );
    await real.keyboard('{Escape}');
    await waitFor(
      () => expect(calendar.getAttribute('aria-expanded'), 'the calendar is closed').toBe('false'),
      POPUP_SHOWN,
    );
    await expect(editedRow(root), 'the first Esc only closed the calendar').not.toBeNull();

    // The second Esc gives the edit up, and nothing was saved.
    await real.keyboard('{Escape}');
    await waitFor(
      () =>
        expect(editedRow(root), `the edit ended (${active().outerHTML.slice(0, 160)})`).toBeNull(),
      RENDER_UPDATE,
    );
    await expect(saved).not.toHaveBeenCalled();
    await expect(document.activeElement).not.toBe(document.body);
  },
};

/**
 * Edit is there for a screen reader at all times, and drawn by the pointer, the focus and the active place
 * (spec phase 6 §4.3 E2): `opacity: 0` at rest, 1 under the pointer and while it holds the focus, and the buttons
 * of the row being edited are always drawn. The rows are read at rest, with the pointer off the grid.
 */
export const RowEditHover: Story = {
  tags: ['no-visual'],
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const opacityOf = (order: string) =>
      Number(
        getComputedStyle(
          rowOf(root, order).querySelector<HTMLElement>('.flg-data-grid-action-buttons')!,
        ).opacity,
      );
    // The pointer a story before this one left may be over a row: it is taken off the grid first.
    await real.unhover(root);
    await waitFor(
      () => expect(opacityOf('DH-1029'), 'Edit is hidden at rest').toBe(0),
      RENDER_UPDATE,
    );
    await expect(opacityOf('DH-1030')).toBe(0);
    const button = editButton(root, 'DH-1029');
    // Hidden by `opacity`, never `visibility` or `display`: a screen reader still browses it.
    await expect(getComputedStyle(button).visibility).toBe('visible');
    await expect(getComputedStyle(button).display).not.toBe('none');
    await expect(button.getAttribute('tabindex')).toBe('-1');

    await real.hover(rowOf(root, 'DH-1029'));
    await waitFor(
      () => expect(opacityOf('DH-1029'), 'Edit shows under the pointer').toBe(1),
      RENDER_UPDATE,
    );
    await expect(opacityOf('DH-1030')).toBe(0);
    await real.unhover(rowOf(root, 'DH-1029'));
    await waitFor(() => expect(opacityOf('DH-1029'), 'Edit hides again').toBe(0), RENDER_UPDATE);

    // The focus shows it too: a row that holds the focus.
    await real.click(cellOf(root, 'DH-1030', 'Customer'));
    await real.unhover(rowOf(root, 'DH-1030'));
    await waitFor(
      () => expect(opacityOf('DH-1030'), 'Edit shows in the row that has the focus').toBe(1),
      RENDER_UPDATE,
    );
    await expect(opacityOf('DH-1029')).toBe(0);

    // The buttons of the row being edited are always drawn.
    await real.click(button);
    await waitFor(() => expect(editedRow(root)).not.toBeNull(), RENDER_UPDATE);
    await real.unhover(rowOf(root, 'DH-1029'));
    await expect(opacityOf('DH-1029')).toBe(1);
  },
};

/**
 * What the stylesheet makes of an editor in a real engine (spec phase 6 §4.3 E2): the cell has no padding and
 * the colour of a control, the field is flush with it (no border, no radius, no shadow, the height of a control),
 * the cell that holds the focus draws the frame of the accent with its halo, and the row keeps its 45px.
 */
export const RowEditLook: Story = {
  tags: ['no-visual'],
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    await real.unhover(root);
    await real.click(editButton(root, 'DH-1028'));
    await waitFor(() => expect(editorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    const cell = cellOf(root, 'DH-1028', 'Customer');
    const style = getComputedStyle(cell);
    await expect(cell.hasAttribute('data-editor')).toBe(true);
    await expect(style.paddingTop).toBe('0px');
    await expect(style.paddingLeft).toBe('0px');
    await expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    const field = cell.querySelector<HTMLElement>('.flg-input')!;
    const fieldStyle = getComputedStyle(field);
    await expect(fieldStyle.borderTopLeftRadius).toBe('0px');
    await expect(fieldStyle.boxShadow).toBe('none');
    await expect(fieldStyle.borderTopColor).toBe('rgba(0, 0, 0, 0)');
    await expect(field.offsetHeight).toBe(34);
    // The row keeps its height, and the field is as wide as its cell.
    await expect(rowOf(root, 'DH-1028').offsetHeight).toBe(45);
    await expect(Math.abs(field.offsetWidth - cell.clientWidth)).toBeLessThanOrEqual(1);
    // The cell with the focus: the outline and the frame of the accent with its halo (an inner shadow of two layers).
    await expect(style.outlineStyle).toBe('solid');
    await expect(style.outlineWidth).toBe('2px');
    await expect(style.boxShadow.split('inset').length - 1).toBe(2);
    // The cell that has no focus has the lines of the sides only.
    const other = cellOf(root, 'DH-1028', 'Qty');
    await expect(getComputedStyle(other).boxShadow.split('inset').length - 1).toBe(2);
    await expect(getComputedStyle(other).outlineStyle).toBe('none');
    // A cell that is no editor is as it was.
    const order = cellOf(root, 'DH-1028', 'Order');
    await expect(order.hasAttribute('data-editor')).toBe(false);
    await expect(getComputedStyle(order).boxShadow).toBe('none');
  },
};

/** A rule that every story of an error uses: the customer is required. */
const REQUIRED_COLUMNS: DataGridColumn<EditOrder>[] = EDIT_COLUMNS.map((column) =>
  column.field === 'customer'
    ? { ...column, validationRules: [{ type: 'required' as const }] }
    : column,
);

/**
 * The words of an error in a cell (spec phase 6 §4.3 E2 "Ô có lỗi"): the cell is marked when the editor lets
 * go of an empty required field, the editor is described by hidden words, and the tooltip opens below the cell
 * while it holds the focus and while the pointer is on it, inside the stage, and closes when neither is.
 */
export const EditErrorTooltip: Story = {
  tags: ['no-visual'],
  args: { columns: REQUIRED_COLUMNS, onSaving: fn() },
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const tip = () =>
      Array.from(editedRow(root)!.querySelectorAll<HTMLElement>('[role="tooltip"]')).find(
        (one) => one.textContent === 'Customer is required',
      );
    await real.click(editButton(root, 'DH-1029'));
    await waitFor(() => expect(editorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await real.fill(editorOf(root, 'Customer'), '');
    await expect(cellOf(root, 'DH-1029', 'Customer').hasAttribute('data-invalid')).toBe(false);
    await real.tab();
    const cell = cellOf(root, 'DH-1029', 'Customer');
    await waitFor(
      () => expect(cell.hasAttribute('data-invalid'), 'the cell is marked').toBe(true),
      RENDER_UPDATE,
    );
    const customer = editorOf(root, 'Customer');
    await expect(customer.getAttribute('aria-invalid')).toBe('true');
    await expect(
      document.getElementById(customer.getAttribute('aria-describedby')!)?.textContent,
    ).toBe('Customer is required');
    // The focus is on the next editor and the pointer is off the grid: no tooltip.
    await real.unhover(root);
    await expect(tip()?.matches(':popover-open')).toBe(false);
    // The frame is the danger colour, whether or not the cell has the focus.
    await expect(getComputedStyle(cell).boxShadow).toContain('inset');

    // The focus comes back: the tooltip opens below the cell, lined up with its start, inside the stage.
    customer.focus();
    await waitFor(
      () => expect(tip()?.matches(':popover-open'), 'the tooltip opens on the focus').toBe(true),
      POPUP_SHOWN,
    );
    const below = () => {
      const box = tip()!.getBoundingClientRect();
      const at = cell.getBoundingClientRect();
      return { box, at };
    };
    // The floating layer places it a frame after it opens.
    await waitFor(
      () =>
        expect(below().box.top, 'the tooltip is below the cell').toBeGreaterThanOrEqual(
          below().at.bottom,
        ),
      RENDER_UPDATE,
    );
    await expect(Math.abs(below().box.left - below().at.left)).toBeLessThanOrEqual(4);
    const stage = canvasElement.closest('.flg-stage') ?? canvasElement;
    await expect(below().box.bottom).toBeLessThanOrEqual(stage.getBoundingClientRect().bottom + 1);

    // The focus goes: it closes. The pointer on the cell opens it again.
    editorOf(root, 'Status').focus();
    await waitFor(
      () => expect(tip()?.matches(':popover-open'), 'the tooltip closes').toBe(false),
      POPUP_SHOWN,
    );
    await real.hover(cell);
    await waitFor(
      () => expect(tip()?.matches(':popover-open'), 'the tooltip opens on the pointer').toBe(true),
      POPUP_SHOWN,
    );
    await real.unhover(cell);
    await waitFor(
      () => expect(tip()?.matches(':popover-open'), 'the tooltip closes').toBe(false),
      POPUP_SHOWN,
    );
    // A save with the field still empty sends nothing and puts the focus on the editor.
    await real.click(root.querySelector<HTMLElement>('button[aria-label="Save DH-1029"]')!);
    await waitFor(
      () => expect(customer, 'the focus is on the refused field').toHaveFocus(),
      RENDER_UPDATE,
    );
    await expect(args.onSaving).not.toHaveBeenCalled();
  },
};

/** The grid of the stories of Delete: the rows are dropped from `data` when the app is told to remove them. */
function DeletableGrid(props: DataGridProps<EditOrder>) {
  const [data, setData] = useState<readonly EditOrder[]>(EDIT_ORDERS);
  return (
    <DataGrid
      {...props}
      data={data}
      onSaving={(changes) => {
        props.onSaving?.(changes);
        const gone = new Set(changes.flatMap((one) => (one.type === 'remove' ? [one.key] : [])));
        setData((now) => now.filter((order) => !gone.has(order.id)));
      }}
    />
  );
}

/**
 * Delete with real keys (spec phase 6 §6.3 "Xoá"): `Enter` on the cell of the buttons goes into them, `Tab` goes
 * from Edit to Delete, `Enter` opens the confirm with Cancel focused, `Esc` closes it and the focus is on the cell
 * of the row, never on the page; Delete in the dialog sends one remove and the focus goes to the row now at that
 * place.
 */
export const DeleteKeys: Story = {
  tags: ['no-visual'],
  args: { editing: { mode: 'row', allowDeleting: true }, onSaving: fn() },
  render: (args) => <DeletableGrid {...args} />,
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const dialog = () => document.querySelector<HTMLDialogElement>('dialog.flg-dialog[open]');
    const remove = (order: string) =>
      root.querySelector<HTMLElement>(`button[aria-label="Delete ${order}"]`)!;
    await real.unhover(root);
    cellOf(root, 'DH-1029', 'Actions').focus();
    await expect(active()).toBe(cellOf(root, 'DH-1029', 'Actions'));
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editButton(root, 'DH-1029')).toHaveFocus(), RENDER_UPDATE);
    await real.tab();
    await expect(remove('DH-1029')).toHaveFocus();
    await real.keyboard('{Enter}');
    await waitFor(() => expect(dialog(), 'the confirm is open').not.toBeNull(), POPUP_SHOWN);
    await expect(dialog()!.textContent).toContain('DH-1029 will be deleted.');
    await waitFor(
      () => expect(active().textContent, 'Cancel has the focus').toBe('Cancel'),
      RENDER_UPDATE,
    );
    // Esc closes it, and the focus is on the cell of the row.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(dialog(), 'the confirm closed').toBeNull(), POPUP_SHOWN);
    await waitFor(
      () =>
        expect(active(), 'the focus is on the cell of the buttons').toBe(
          cellOf(root, 'DH-1029', 'Actions'),
        ),
      RENDER_UPDATE,
    );
    await expect(saved).not.toHaveBeenCalled();

    // Delete in the dialog: Tab from Cancel to Delete, Enter.
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editButton(root, 'DH-1029')).toHaveFocus(), RENDER_UPDATE);
    await real.tab();
    await real.keyboard('{Enter}');
    await waitFor(() => expect(dialog()).not.toBeNull(), POPUP_SHOWN);
    await waitFor(() => expect(active().textContent).toBe('Cancel'), RENDER_UPDATE);
    await real.tab();
    await expect(active().textContent).toBe('Delete');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(dialog(), 'the confirm closed').toBeNull(), POPUP_SHOWN);
    await expect(saved).toHaveBeenCalledTimes(1);
    const [changes] = saved.mock.calls[0] as [{ type: string; key: string }[]];
    await expect(changes).toMatchObject([{ type: 'remove', key: 'DH-1029' }]);
    // The row is gone and the focus is in the grid, on the row now at its place.
    await waitFor(
      () => expect(root.textContent, 'the row left').not.toContain('DH-1029'),
      RENDER_UPDATE,
    );
    await waitFor(
      () => expect(tableOf(root).contains(active()), 'the focus is in the grid').toBe(true),
      RENDER_UPDATE,
    );
    await expect(active().closest('tr')).toBe(rowOf(root, 'DH-1028'));
  },
};

/** The rows of E2 as the mockup draws them (names, dates and figures are the mockup's). */
const E2_ORDERS: readonly EditOrder[] = [
  ['DH-1026', 'Nhà sách Đông A', '2026-11-04', 'delivered', 40, 32400000],
  ['DH-1027', 'Phạm Gia Bảo', '2026-11-05', 'cancelled', 1, 890000],
  ['DH-1028', 'Cà phê Sương Sớm', '2026-11-05', 'processing', 25, 9750000],
  ['DH-1029', 'Hoàng Đức Long', '2026-11-06', 'delivered', 3, 2100000],
  ['DH-1030', 'Công ty Thịnh Vượng', '2026-11-07', 'new', 60, 54000000],
].map(([id, customer, date, status, qty, total]) => ({
  id: id as string,
  customer: customer as string,
  assignee: 'lan',
  date: date as string,
  status: status as EditOrder['status'],
  channel: 'Store',
  qty: qty as number,
  total: total as number,
  paid: false,
  note: '',
}));

const E2_BADGES = {
  new: { variant: 'accent', text: 'New' },
  processing: { variant: 'warning', text: 'Processing' },
  delivered: { variant: 'success', text: 'Delivered' },
  cancelled: { variant: 'danger', text: 'Cancelled' },
} as const;

/** E2's columns: the six of the crop, the status as a Badge with a lookup, the total read-only. */
const E2_COLUMNS: DataGridColumn<EditOrder>[] = [
  { field: 'id', caption: 'Order', rowHeader: true, width: 110, allowEditing: false },
  { field: 'customer', caption: 'Customer', width: 260 },
  { field: 'date', caption: 'Order date', dataType: 'date', width: 190 },
  {
    field: 'status',
    caption: 'Status',
    width: 190,
    lookup: { items: STATUS_ITEMS, valueField: 'value', displayField: 'text' },
    cell: ({ value }) => <Badge variant={E2_BADGES[value].variant}>{E2_BADGES[value].text}</Badge>,
  },
  { field: 'qty', caption: 'Qty', dataType: 'number', width: 150 },
  {
    field: 'total',
    caption: 'Total',
    dataType: 'number',
    width: 190,
    allowEditing: false,
    format: { style: 'currency', currency: 'VND', maximumFractionDigits: 0 },
  },
];

/** The grid of E2 (a): in a card as wide as the mockup's, 1317px, with the 10px of padding the mockup gives it. */
const E2Grid = (props: Partial<DataGridProps<EditOrder>>) => (
  <div style={{ width: 1317 }}>
    <style>{'.e2-look .flg-table-frame { scrollbar-width: none; }'}</style>
    <Card className="e2-look" style={{ padding: 10 }}>
      <DataGrid
        data={E2_ORDERS}
        rowKey="id"
        columns={E2_COLUMNS}
        aria-label="Orders"
        locale="vi-VN"
        paging={false}
        editing={{ mode: 'row', allowDeleting: true }}
        onSaving={() => {}}
        {...props}
      />
    </Card>
  </div>
);

/**
 * E2, crop a (spec phase 6 §4.3 E2): DH-1028 in row mode, its editable cells as editors (Customer focused with
 * the frame of 2px and the halo, a DatePicker, a Select, a NumberInput; Order and Total as text; ✓ and ✕ 4px
 * apart), DH-1029 hovered with Edit and Delete 2px apart (the harness hovers what has `data-visual-hover`). Not
 * as in the mockup: every row is 45px (the owner's choice, OQ 1: the mockup's resting rows are 35.6px), the
 * action column is 72px and last, the words are English, and the caret is not drawn.
 */
export const EditRow: Story = {
  tags: ['viewport-1440x720'],
  render: () => <E2Grid />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const real = await realUserEvent();
    if (real) await real.unhover(root);
    editButton(root, 'DH-1028').click();
    await waitFor(
      () => expect(editorOf(root, 'Customer'), 'the customer editor has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );
    await expect((editorOf(root, 'Customer') as HTMLInputElement).value).toBe('Cà phê Sương Sớm');
    await expect((editorOf(root, 'Order date') as HTMLInputElement).value).toBe('05/11/2026');
    await expect(editorOf(root, 'Status').textContent).toContain('Processing');
    await expect((editorOf(root, 'Qty') as HTMLInputElement).value).toBe('25');
    // Order and Total are text, not editors.
    for (const caption of ['Order', 'Total'])
      await expect(cellOf(root, 'DH-1028', caption).hasAttribute('data-editor')).toBe(false);
    await expect(cellOf(root, 'DH-1028', 'Total').textContent).toContain('9.750.000');
    const save = root.querySelector<HTMLElement>('button[aria-label="Save DH-1028"]')!;
    const cancel = root.querySelector<HTMLElement>('button[aria-label="Cancel editing DH-1028"]')!;
    await expect(
      Math.round(cancel.getBoundingClientRect().left - save.getBoundingClientRect().right),
    ).toBe(4);
    // DH-1029 shows Edit and Delete, 2px apart, as the row under the pointer does.
    const hovered = rowOf(root, 'DH-1029');
    hovered.setAttribute('data-visual-hover', '');
    const pair = [
      editButton(root, 'DH-1029'),
      root.querySelector<HTMLElement>('button[aria-label="Delete DH-1029"]')!,
    ];
    await expect(
      Math.round(pair[1]!.getBoundingClientRect().left - pair[0]!.getBoundingClientRect().right),
    ).toBe(2);
    await expect(rowOf(root, 'DH-1028').offsetHeight).toBe(45);
    // The columns and the buttons fit the frame.
    const frame = tableOf(root).parentElement!;
    await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
    await noTitleIsCut(canvasElement);
  },
};

/**
 * The confirm before a delete (outside the mockups: the Dialog's own look): the grid of E2 with the dialog open for
 * DH-1027 and Cancel focused. The stage is the viewport, as the Dialog's stories have it.
 */
export const ConfirmDelete: Story = {
  parameters: { stage: 'viewport' },
  render: () => <E2Grid />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    root.querySelector<HTMLElement>('button[aria-label="Delete DH-1027"]')!.click();
    const dialog = () => document.querySelector<HTMLDialogElement>('dialog.flg-dialog[open]');
    await waitFor(() => expect(dialog(), 'the confirm is open').not.toBeNull(), POPUP_SHOWN);
    await expect(dialog()!.textContent).toContain('Delete this row?');
    await expect(dialog()!.textContent).toContain('DH-1027 will be deleted.');
    await waitFor(
      () => expect(document.activeElement?.textContent, 'Cancel has the focus').toBe('Cancel'),
      RENDER_UPDATE,
    );
    await noTitleIsCut(canvasElement);
  },
};

/** The cell that is being edited in cell mode: the one `td` with `data-editing`. */
const editedCell = (root: HTMLElement) =>
  tableOf(root).querySelector<HTMLElement>('td[data-editing], th[data-editing]');
/** The editor of the cell being edited, by its label. */
const cellEditorOf = (root: HTMLElement, caption: string) =>
  editedCell(root)!.querySelector<HTMLElement>(`[aria-label="${caption}"]`)!;
/** Gives the focus to a cell, as a user's arrow keys would leave it there. */
const focusCell = (root: HTMLElement, order: string, caption: string) =>
  cellOf(root, order, caption).focus();

/** A grid with a button before it and one after it, so the page's own Tab stops are there to be reached. */
function Between(props: DataGridProps<EditOrder>) {
  return (
    <>
      <button type="button">Before</button>
      <DataGrid {...props} />
      <button type="button">After</button>
    </>
  );
}

/**
 * Cell mode with real keys (spec phase 6 §3.6, §6.3 "Năm chế độ"): a press starts the edit in the cell with the caret
 * at the end; `Enter` on a cell starts it and a character opens it with that character as its text, typed once;
 * `Tab` commits the cell and opens the next one that can be edited, across the rows, and each commit is one
 * `onSaving`; `Tab` at the last editable cell and `Shift+Tab` at the first leave the grid. What a burst of keys
 * does is not counted: the story asserts what it ends in.
 */
export const CellEditKeys: Story = {
  tags: ['no-visual'],
  args: { editing: { mode: 'cell' }, onSaving: fn() },
  render: (args) => <Between {...args} />,
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const table = tableOf(root);
    const [before, after] = Array.from(canvasElement.querySelectorAll('button')).filter(
      (button) => !table.contains(button),
    );

    // A press starts the edit of that cell and no other, with the caret at the end of its text.
    await real.click(cellOf(root, 'DH-1028', 'Customer'));
    await waitFor(
      () => expect(cellEditorOf(root, 'Customer'), 'the editor has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );
    await expect(editedCell(root)).toBe(cellOf(root, 'DH-1028', 'Customer'));
    await expect(table.querySelectorAll('[data-editor]')).toHaveLength(1);
    await expect(table.querySelector('tr[data-editing]')).toBeNull();
    const customer = cellEditorOf(root, 'Customer') as HTMLInputElement;
    await expect(customer.value).toBe('Công ty Bình Minh');
    await expect(customer.selectionStart).toBe(customer.value.length);

    // `Tab` commits it (one call, the changed field only) and opens the next cell: Status.
    await real.fill(customer, 'Nguyễn Văn Hoa');
    await real.tab();
    await waitFor(
      () =>
        expect(editedCell(root), 'the next cell is being edited').toBe(
          cellOf(root, 'DH-1028', 'Status'),
        ),
      RENDER_UPDATE,
    );
    await expect(saved).toHaveBeenCalledTimes(1);
    const [changes] = saved.mock.calls[0] as [{ type: string; key: string; data: object }[]];
    await expect(changes).toMatchObject([
      { type: 'update', key: 'DH-1028', data: { customer: 'Nguyễn Văn Hoa' } },
    ]);
    await expect(Object.keys(changes[0]!.data)).toEqual(['customer']);
    await expect(active()).toBe(cellEditorOf(root, 'Status'));

    // Qty, Order date, Paid, then the next row's Customer: Total and Order cannot be edited.
    const visited: string[] = [];
    for (let tabs = 0; tabs < 4; tabs += 1) {
      await real.tab();
      await waitFor(
        () => expect(editedCell(root), 'a cell is being edited').not.toBeNull(),
        RENDER_UPDATE,
      );
      visited.push(
        `${editedCell(root)!.closest('tr')!.textContent!.slice(0, 7)} ${nameOf(active())}`,
      );
    }
    await expect(visited).toEqual([
      'DH-1028 Qty',
      'DH-1028 Order date',
      'DH-1028 Paid',
      'DH-1027 Customer',
    ]);
    // Nothing was changed in them: no other call. `Shift+Tab` goes back across the row boundary.
    await expect(saved).toHaveBeenCalledTimes(1);
    await real.tab({ shift: true });
    await waitFor(
      () => expect(editedCell(root)).toBe(cellOf(root, 'DH-1028', 'Paid')),
      RENDER_UPDATE,
    );

    // `Esc` gives the value up and the focus stays on the cell.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(editedCell(root), 'the edit ended').toBeNull(), RENDER_UPDATE);
    await expect(active()).toBe(cellOf(root, 'DH-1028', 'Paid'));
    // `Enter` on a cell starts the edit with the value kept.
    focusCell(root, 'DH-1029', 'Customer');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await expect((cellEditorOf(root, 'Customer') as HTMLInputElement).value).toBe('Trần Minh Anh');
    await real.keyboard('{Escape}');
    await waitFor(() => expect(editedCell(root)).toBeNull(), RENDER_UPDATE);
    await expect(active()).toBe(cellOf(root, 'DH-1029', 'Customer'));

    // A character opens the editor with that character as its text, typed once.
    await real.keyboard('z');
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await expect((cellEditorOf(root, 'Customer') as HTMLInputElement).value).toBe('z');
    await real.keyboard('{Escape}');
    await waitFor(() => expect(editedCell(root)).toBeNull(), RENDER_UPDATE);
    await expect(cellOf(root, 'DH-1029', 'Customer').textContent).toBe('Trần Minh Anh');

    // `Enter` in an editor commits, and the focus stays on the cell; nothing was changed, so nothing is sent.
    await real.keyboard('{Enter}');
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editedCell(root)).toBeNull(), RENDER_UPDATE);
    await expect(active()).toBe(cellOf(root, 'DH-1029', 'Customer'));
    await expect(saved).toHaveBeenCalledTimes(1);

    // At the last editable cell `Tab` commits and leaves the grid: the key is not cancelled.
    // (A press on a boolean cell flips it, so the editor of its Checkbox is opened by the key.)
    focusCell(root, 'DH-1026', 'Paid');
    await real.keyboard('{Enter}');
    await waitFor(
      () => expect(editedCell(root)).toBe(cellOf(root, 'DH-1026', 'Paid')),
      RENDER_UPDATE,
    );
    await real.tab();
    await waitFor(
      () => expect(after, 'the focus left the grid for what follows it').toHaveFocus(),
      RENDER_UPDATE,
    );
    await expect(editedCell(root)).toBeNull();
    // `Shift+Tab` at the first one leaves the grid backwards.
    await real.click(cellOf(root, 'DH-1030', 'Customer'));
    await waitFor(
      () => expect(editedCell(root)).toBe(cellOf(root, 'DH-1030', 'Customer')),
      RENDER_UPDATE,
    );
    await real.tab({ shift: true });
    await waitFor(
      () => expect(before, 'the focus left the grid backwards').toHaveFocus(),
      RENDER_UPDATE,
    );
    await expect(editedCell(root)).toBeNull();
  },
};

/**
 * The keys of an editor's popups stay its own in cell mode (spec phase 6 §6.3): in a Combobox the arrows move in
 * the list and `Enter` chooses (it commits nothing), the next `Enter` commits; in the calendar of a DatePicker
 * the arrows move the day and `Enter` picks it, `Esc` closes the calendar and the edit goes on, the next `Esc` gives
 * it up.
 */
export const CellEditPopupKeys: Story = {
  tags: ['no-visual'],
  args: {
    editing: { mode: 'cell' },
    onSaving: fn(),
    columns: [
      EDIT_COLUMNS[0]!,
      {
        field: 'assignee',
        caption: 'Assignee',
        width: 180,
        lookup: {
          items: [
            { value: 'lan', text: 'Lan' },
            { value: 'huy', text: 'Huy' },
            { value: 'mai', text: 'Mai' },
          ],
          valueField: 'value',
          displayField: 'text',
          searchable: true,
        },
      },
      EDIT_COLUMNS[4]!,
    ],
  },
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    await real.unhover(root);

    // The Combobox: the arrow opens the list and moves in it, Enter chooses; the edit is still open.
    await real.click(cellOf(root, 'DH-1028', 'Assignee'));
    const box = () => cellEditorOf(root, 'Assignee') as HTMLInputElement;
    await waitFor(() => expect(box(), 'the Combobox has the focus').toHaveFocus(), RENDER_UPDATE);
    await real.keyboard('{ArrowDown}');
    await waitFor(
      () => expect(box().getAttribute('aria-expanded'), 'the list is open').toBe('true'),
      POPUP_SHOWN,
    );
    await real.keyboard('{ArrowDown}');
    await real.keyboard('{Enter}');
    await waitFor(
      () => expect(box().getAttribute('aria-expanded'), 'the list is closed').toBe('false'),
      POPUP_SHOWN,
    );
    await expect(saved, 'Enter chose in the list and committed nothing').not.toHaveBeenCalled();
    await expect(editedCell(root)).toBe(cellOf(root, 'DH-1028', 'Assignee'));
    await expect(box().value).not.toBe('Lan');
    // The next Enter commits it, and the focus stays on the cell.
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editedCell(root), 'the edit ended').toBeNull(), RENDER_UPDATE);
    await expect(saved).toHaveBeenCalledTimes(1);
    await expect(active()).toBe(cellOf(root, 'DH-1028', 'Assignee'));

    // The DatePicker: the calendar takes its keys, Esc closes it first, the edit goes on.
    await real.click(cellOf(root, 'DH-1028', 'Order date'));
    const field = () => cellEditorOf(root, 'Order date') as HTMLInputElement;
    await waitFor(() => expect(field()).toHaveFocus(), RENDER_UPDATE);
    const calendar = editedCell(root)!.querySelector<HTMLElement>('[aria-label="Choose date"]')!;
    await real.click(calendar);
    await waitFor(
      () => expect(calendar.getAttribute('aria-expanded'), 'the calendar is open').toBe('true'),
      POPUP_SHOWN,
    );
    await real.keyboard('{ArrowRight}');
    await real.keyboard('{Enter}');
    await waitFor(
      () =>
        expect(calendar.getAttribute('aria-expanded'), 'the calendar closed on the pick').toBe(
          'false',
        ),
      POPUP_SHOWN,
    );
    await expect(field().value).toBe('11/06/2026');
    await expect(saved, 'picking a day committed nothing').toHaveBeenCalledTimes(1);
    await expect(editedCell(root)).toBe(cellOf(root, 'DH-1028', 'Order date'));
    await real.click(calendar);
    await waitFor(() => expect(calendar.getAttribute('aria-expanded')).toBe('true'), POPUP_SHOWN);
    await real.keyboard('{Escape}');
    await waitFor(
      () => expect(calendar.getAttribute('aria-expanded'), 'the calendar is closed').toBe('false'),
      POPUP_SHOWN,
    );
    await expect(editedCell(root), 'the first Esc only closed the calendar').not.toBeNull();
    await real.keyboard('{Escape}');
    await waitFor(() => expect(editedCell(root), 'the edit ended').toBeNull(), RENDER_UPDATE);
    await expect(saved, 'giving up commits nothing').toHaveBeenCalledTimes(1);
    await expect(active()).toBe(cellOf(root, 'DH-1028', 'Order date'));
  },
};

/** E2 (b)'s columns: the four of the crop, in a table of 631px with the 72px of buttons. */
const E2_CELL_COLUMNS: DataGridColumn<EditOrder>[] = [
  { field: 'id', caption: 'Order', rowHeader: true, width: 100, allowEditing: false },
  { field: 'customer', caption: 'Customer', width: 217, validationRules: [{ type: 'required' }] },
  { field: 'date', caption: 'Order date', dataType: 'date', width: 130 },
  {
    field: 'status',
    caption: 'Status',
    width: 110,
    allowEditing: false,
    lookup: { items: STATUS_ITEMS, valueField: 'value', displayField: 'text' },
    cell: ({ value }) => <Badge variant={E2_BADGES[value].variant}>{E2_BADGES[value].text}</Badge>,
  },
];

/** The grid of E2 (b): in a card whose table is 631px, as the mockup's two are, with the 10px of padding. */
const E2CellGrid = ({ from, ...props }: Partial<DataGridProps<EditOrder>> & { from: number }) => (
  <div style={{ width: 653 }}>
    <style>{'.e2-look .flg-table-frame { scrollbar-width: none; }'}</style>
    <Card className="e2-look" style={{ padding: 10 }}>
      <DataGrid
        data={E2_ORDERS.slice(from, from + 4)}
        rowKey="id"
        columns={E2_CELL_COLUMNS}
        aria-label="Orders"
        locale="vi-VN"
        paging={false}
        editing={{ mode: 'cell', allowDeleting: true }}
        onSaving={() => {}}
        {...props}
      />
    </Card>
  </div>
);

/**
 * E2, crop b on the left (spec phase 6 §4.3 E2): cell mode, DH-1029 · Customer is the one editor, with its text and
 * the caret at its end and the frame of the focus, no side lines; Delete is shown on that row (it holds the focus).
 * Not as in the mockup: every row is 45px (OQ 1; the mockup's resting rows are 35.6px), the action column is 72px and
 * last, the words are English, the caret is not drawn, and the column widths are the ones that fit 631px.
 */
export const EditCell: Story = {
  render: () => <E2CellGrid from={1} />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const real = await realUserEvent();
    if (real) await real.unhover(root);
    cellOf(root, 'DH-1029', 'Customer').click();
    await waitFor(
      () => expect(cellEditorOf(root, 'Customer'), 'the editor has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );
    const field = cellEditorOf(root, 'Customer') as HTMLInputElement;
    await expect(field.value).toBe('Hoàng Đức Long');
    await expect(field.selectionStart).toBe(field.value.length);
    await expect(editedCell(root)).toBe(cellOf(root, 'DH-1029', 'Customer'));
    // The one editor, and the row has no lines at the sides: only the cell has the frame of the focus.
    await expect(tableOf(root).querySelectorAll('[data-editor]')).toHaveLength(1);
    await expect(tableOf(root).querySelector('tr[data-editing]')).toBeNull();
    await expect(getComputedStyle(editedCell(root)!).boxShadow.split('inset').length - 1).toBe(2);
    // Delete shows on the row that holds the focus, and not on the others.
    const shown = (order: string) =>
      Number(
        getComputedStyle(
          rowOf(root, order).querySelector<HTMLElement>('.flg-data-grid-action-buttons')!,
        ).opacity,
      );
    await expect(shown('DH-1029')).toBe(1);
    await expect(shown('DH-1028')).toBe(0);
    await expect(rowOf(root, 'DH-1029').offsetHeight).toBe(45);
    // The columns and the buttons fit the frame, which is as wide as the mockup's table.
    const frame = tableOf(root).parentElement!;
    await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
    await expect(frame.offsetWidth).toBe(631);
    await noTitleIsCut(canvasElement);
  },
};

/**
 * E2, crop b on the right (spec phase 6 §4.3 E2 "Ô có lỗi"): DH-1026 · Customer emptied and `Enter` pressed: the editor
 * stays with the frame in danger, the icon at its end and the tooltip below it, open while the cell holds the focus.
 * The tooltip is in the top layer and adds no height, so the story asserts it ends inside the stage (it stands over
 * the rows below the cell). Not as in the mockup: the rows are 45px, the words are English and the action column is
 * 72px.
 */
export const EditCellError: Story = {
  render: () => <E2CellGrid from={0} />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const real = await realUserEvent();
    if (real) await real.unhover(root);
    cellOf(root, 'DH-1026', 'Customer').click();
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await userEvent.clear(cellEditorOf(root, 'Customer'));
    await userEvent.keyboard('{Enter}');
    const cell = cellOf(root, 'DH-1026', 'Customer');
    await waitFor(
      () => expect(cell.hasAttribute('data-invalid'), 'the cell is refused').toBe(true),
      RENDER_UPDATE,
    );
    // The commit failed its rule: the editor stays, with the focus.
    await expect(editedCell(root)).toBe(cell);
    await expect(cellEditorOf(root, 'Customer')).toHaveFocus();
    await expect(cell.querySelector('.flg-data-grid-editor-alert')).not.toBeNull();
    const tip = () =>
      Array.from(root.querySelectorAll<HTMLElement>('[role="tooltip"]')).find(
        (one) => one.textContent === 'Customer is required',
      );
    await waitFor(
      () => expect(tip()?.matches(':popover-open'), 'the tooltip is open').toBe(true),
      POPUP_SHOWN,
    );
    // It stands below the cell (the floating layer places it a frame after it opens), lined up with its start.
    await waitFor(
      () =>
        expect(
          tip()!.getBoundingClientRect().top,
          'the tooltip is below the cell',
        ).toBeGreaterThanOrEqual(cell.getBoundingClientRect().bottom),
      RENDER_UPDATE,
    );
    await expect(
      Math.abs(tip()!.getBoundingClientRect().left - cell.getBoundingClientRect().left),
    ).toBeLessThanOrEqual(4);
    const stage = canvasElement.closest('.flg-stage') ?? canvasElement;
    await expect(tip()!.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      stage.getBoundingClientRect().bottom + 1,
    );
    await expect(rowOf(root, 'DH-1026').offsetHeight).toBe(45);
    await noTitleIsCut(canvasElement);
  },
};

/**
 * Adding a row with real keys (spec phase 6 §6.3 "Thêm dòng"): the toolbar's button is reached by `Tab`, `Enter` on
 * it adds a row that is edited at once with the focus in its first editor, `Esc` drops a new row that was given
 * nothing and the focus is in the grid, never on the page; a row that was given a name is sent as one insert.
 */
export const AddRowKeys: Story = {
  tags: ['no-visual'],
  args: {
    editing: { mode: 'row', allowAdding: true },
    searchPanel: true,
    onSaving: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const newRow = () => tableOf(root).querySelector<HTMLTableRowElement>('tr[data-new]');
    await real.unhover(root);
    root.querySelector<HTMLElement>('input[type="search"], [role="searchbox"]')!.focus();
    await real.tab();
    await expect(active()).toBe(root.querySelector('.flg-data-grid-toolbar button'));
    await expect(active().textContent).toBe('Add row');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(newRow(), 'a new row is drawn').not.toBeNull(), RENDER_UPDATE);
    await waitFor(
      () => expect(editorOf(root, 'Customer'), 'the first editor has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );
    await expect(editedRow(root)).toBe(newRow());
    // The row was given nothing: Esc drops it, and the focus is in the grid.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(newRow(), 'the new row went').toBeNull(), RENDER_UPDATE);
    await waitFor(
      () => expect(tableOf(root).contains(active()), 'the focus is in the grid').toBe(true),
      RENDER_UPDATE,
    );
    await expect(saved).not.toHaveBeenCalled();

    // A second row, given a name, is sent as one insert whose key is not the first one's.
    root.querySelector<HTMLElement>('.flg-data-grid-toolbar button')!.focus();
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await real.keyboard('Hoa Mai');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1), RENDER_UPDATE);
    const [changes] = saved.mock.calls[0] as [{ type: string; key: string; data: object }[]];
    await expect(changes).toMatchObject([
      { type: 'insert', key: 'flg-new-2', data: { customer: 'Hoa Mai' } },
    ]);
  },
};

const LONG_ORDERS: readonly EditOrder[] = Array.from({ length: 200 }, (_, index) => ({
  id: `DH-${index + 1}`,
  customer: `Customer ${index + 1}`,
  assignee: 'Ngô Quang Huy',
  date: '2026-11-13',
  status: 'new',
  channel: 'Web',
  qty: index + 1,
  total: (index + 1) * 1000,
  paid: false,
  note: '',
}));
const LONG_COLUMNS: DataGridColumn<EditOrder>[] = [
  { field: 'id', caption: 'Order', rowHeader: true, width: 110, allowEditing: false },
  { field: 'customer', caption: 'Customer', width: 200 },
  { field: 'qty', caption: 'Qty', dataType: 'number', width: 130 },
];

/** A virtual grid with a button that adds a row through the handle. */
function VirtualAdder(props: DataGridProps<EditOrder>) {
  const handle = useRef<DataGridHandle>(null);
  return (
    <>
      <button type="button" onClick={() => handle.current?.addRow()}>
        Add through the handle
      </button>
      <DataGrid ref={handle} {...props} />
    </>
  );
}

/**
 * Cell mode in a virtual grid of 200 rows, which jsdom cannot scroll, in a real engine (spec phase 6 §6.3): `Tab`
 * from the last cell of the last drawn row reveals the next row, which the window has not drawn, and opens its
 * editor there; `addRow()` with the new row at the end reveals it and focuses its first editor. Each row ends
 * inside the frame, under the heading, with the focus in its editor.
 */
export const VirtualCellKeys: Story = {
  tags: ['no-visual'],
  args: {
    data: LONG_ORDERS,
    columns: LONG_COLUMNS,
    scrolling: 'virtual',
    height: 360,
    editing: { mode: 'cell', allowAdding: true, newRowPosition: 'last' },
    onSaving: fn(),
  },
  render: (args) => <VirtualAdder {...args} />,
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const table = tableOf(root);
    const frame = table.parentElement!;
    const drawn = () =>
      Array.from(table.tBodies[0]!.rows).filter((row) =>
        row.classList.contains('flg-data-grid-row'),
      );
    const nameOfRow = (row: HTMLTableRowElement) => row.cells[0]!.textContent!.trim();
    /** Whether a row stands in the frame, under the heading. */
    const inFrame = (row: HTMLElement) => {
      const box = row.getBoundingClientRect();
      const view = frame.getBoundingClientRect();
      const head = table.tHead!.getBoundingClientRect();
      return box.top >= head.bottom - 1 && box.bottom <= view.bottom + 1;
    };
    await real.unhover(root);

    // A row far down is drawn; the last row the window draws has the editor of its last cell opened with `Enter`.
    frame.scrollTop = 40 * 45;
    await waitFor(
      () =>
        expect(
          drawn().some((row) => nameOfRow(row) === 'DH-50'),
          'the window moved',
        ).toBe(true),
      RENDER_UPDATE,
    );
    const last = drawn().at(-1)!;
    const lastName = nameOfRow(last);
    const number = Number(lastName.slice(3));
    cellOf(root, lastName, 'Qty').focus({ preventScroll: true });
    await real.keyboard('{Enter}');
    await waitFor(
      () =>
        expect(
          cellEditorOf(root, 'Qty'),
          'the editor of the last drawn row has the focus',
        ).toHaveFocus(),
      RENDER_UPDATE,
    );

    // `Tab` goes to the next row, which the window had not drawn: it is revealed, and its editor has the focus.
    await real.keyboard('{Tab}');
    const next = `DH-${number + 1}`;
    await waitFor(
      () =>
        expect(cellEditorOf(root, 'Customer'), `the editor of ${next} has the focus`).toHaveFocus(),
      RENDER_UPDATE,
    );
    await expect(editedCell(root)).toBe(cellOf(root, next, 'Customer'));
    await waitFor(
      () => expect(inFrame(rowOf(root, next)), `${next} is in the frame`).toBe(true),
      RENDER_UPDATE,
    );
    await real.keyboard('{Escape}');

    // `addRow()` with the new row at the end: it is revealed, and its first editor has the focus.
    await real.click(canvasElement.querySelector<HTMLElement>('button')!);
    await waitFor(
      () => expect(table.querySelector('tr[data-new]'), 'the new row is drawn').not.toBeNull(),
      RENDER_UPDATE,
    );
    await waitFor(
      () => expect(cellEditorOf(root, 'Customer'), 'its first editor has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );
    const fresh = table.querySelector<HTMLElement>('tr[data-new]')!;
    await expect(editedCell(root)).toBe(fresh.querySelector('td[data-editor]'));
    await waitFor(
      () => expect(inFrame(fresh), 'the new row is in the frame').toBe(true),
      RENDER_UPDATE,
    );
    await expect(saved).not.toHaveBeenCalled();
  },
};

/**
 * Batch mode with real keys (spec phase 6 §3.6, §6.3 "Chế độ batch"): `Enter` commits a cell as a change that is
 * marked and sent to nothing; `Tab` goes from the toolbar through the save bar (Discard changes, Save changes) into
 * the grid; `Enter` on Save changes sends every change in one `onSaving`; the focus is in the grid after the bar goes,
 * after a save and after Discard changes, never on the page. What a burst of keys does is not counted.
 */
export const BatchKeys: Story = {
  tags: ['no-visual'],
  args: {
    editing: { mode: 'batch', allowAdding: true, allowDeleting: true },
    searchPanel: true,
    onSaving: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const table = tableOf(root);
    const bar = () => root.querySelector<HTMLElement>('.flg-data-grid-savebar');
    const toolbarButton = () =>
      Array.from(root.querySelectorAll<HTMLElement>('.flg-data-grid-toolbar button')).at(-1)!;
    await real.unhover(root);

    // `Enter` commits a cell: a change, a bar, and nothing sent.
    await real.click(cellOf(root, 'DH-1028', 'Customer'));
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await real.fill(cellEditorOf(root, 'Customer'), 'Nguyễn Văn Hoa');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(bar(), 'the bar shows').not.toBeNull(), RENDER_UPDATE);
    await expect(bar()!.textContent).toContain('1 unsaved change');
    await expect(cellOf(root, 'DH-1028', 'Customer').hasAttribute('data-changed')).toBe(true);
    await expect(saved).not.toHaveBeenCalled();
    await expect(root.querySelector('.flg-data-grid-main')!.firstElementChild).toBe(bar());
    await expect(toolbarButton().getAttribute('data-variant')).toBe('secondary');

    // `Tab` from the last button of the toolbar goes through the bar into the grid, and `Shift+Tab` back.
    toolbarButton().focus();
    await real.tab();
    await expect(active().textContent).toBe('Discard changes');
    await real.tab();
    await expect(active().textContent).toBe('Save changes');
    await real.tab();
    await expect(table.contains(active()), 'the grid has the focus').toBe(true);
    await real.tab({ shift: true });
    await expect(active().textContent).toBe('Save changes');

    // `Enter` on Save changes sends the one change; the bar goes and the focus is in the grid.
    await real.keyboard('{Enter}');
    await waitFor(() => expect(saved, 'one onSaving').toHaveBeenCalledTimes(1), RENDER_UPDATE);
    const [changes] = saved.mock.calls[0] as [{ type: string; key: string; data: object }[]];
    await expect(changes).toMatchObject([
      { type: 'update', key: 'DH-1028', data: { customer: 'Nguyễn Văn Hoa' } },
    ]);
    await waitFor(() => expect(bar(), 'the bar went').toBeNull(), RENDER_UPDATE);
    await waitFor(
      () =>
        expect(table.contains(active()), 'the focus is in the grid, not on the page').toBe(true),
      RENDER_UPDATE,
    );
    await expect(toolbarButton().getAttribute('data-variant')).toBe('primary');

    // A mark for deletion, and Discard changes: the focus is in the grid again.
    await real.click(cellOf(root, 'DH-1030', 'Customer'));
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await real.keyboard('{Escape}');
    root.querySelector<HTMLElement>('button[aria-label="Delete DH-1030"]')!.click();
    await waitFor(
      () =>
        expect(rowOf(root, 'DH-1030').hasAttribute('data-deleted'), 'the row is marked').toBe(true),
      RENDER_UPDATE,
    );
    await expect(bar()!.textContent).toContain('1 unsaved change');
    toolbarButton().focus();
    await real.tab();
    await expect(active().textContent).toBe('Discard changes');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(bar(), 'the bar went').toBeNull(), RENDER_UPDATE);
    await expect(rowOf(root, 'DH-1030').hasAttribute('data-deleted')).toBe(false);
    await waitFor(
      () =>
        expect(table.contains(active()), 'the focus is in the grid, not on the page').toBe(true),
      RENDER_UPDATE,
    );
    await expect(saved, 'discarding sends nothing').toHaveBeenCalledTimes(1);

    // A press on the words of the bar moves no focus.
    await real.click(cellOf(root, 'DH-1029', 'Customer'));
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await real.fill(cellEditorOf(root, 'Customer'), 'Một cái tên');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(bar()).not.toBeNull(), RENDER_UPDATE);
    const place = active();
    // The press lands on the words, but is aimed through the bar (a named group): the words alone are found by their
    // text, which the live region says as well once it announces, and two matches fail the press.
    const words = bar()!
      .querySelector<HTMLElement>('.flg-data-grid-savebar-text')!
      .getBoundingClientRect();
    const frame = bar()!.getBoundingClientRect();
    const x = Math.round(words.left + Math.min(8, words.width / 2));
    const y = Math.round(words.top + words.height / 2);
    await expect(
      document.elementFromPoint(x, y)?.closest('.flg-data-grid-savebar-text'),
      'the point is on the words',
    ).not.toBeNull();
    await real.click(bar()!, {
      position: { x: x - Math.round(frame.left), y: y - Math.round(frame.top) },
    });
    await expect(active(), 'the press on the words left the focus where it was').toBe(place);
  },
};

/**
 * E2, crop c (spec phase 6 §4.3 E2 "Batch"): batch mode in a card with its toolbar and the save bar joined to the top of
 * the frame. The new row is first ("+ (new)", "—" in Total), DH-1027 is marked for deletion (red wash, muted, struck,
 * Undo, the cell of the buttons not struck) and DH-1028 has two changed cells (Order date, Status): "3 unsaved changes".
 * Not as in the mockup: every row is 45px (OQ 1; the mockup's resting rows are 35.6px), the add button is `md`, last and
 * `secondary` while the bar shows (G1, spec §4.3), the action column is 72px and last, the words are English, and the
 * story leaves `csvExport` off, so G1's export button is not drawn (the crop is E2's, and has none).
 */
export const EditBatch: Story = {
  tags: ['viewport-1440x720'],
  args: { onSaving: fn() },
  render: ({ onSaving }) => (
    <E2Grid
      caption="Orders"
      aria-label={undefined}
      editing={{ mode: 'batch', allowAdding: true, allowDeleting: true }}
      initNewRow={() => ({ status: 'new' })}
      onSaving={onSaving}
    />
  ),
  play: async ({ canvasElement, args }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const real = await realUserEvent();
    if (real) await real.unhover(root);
    const bar = () => root.querySelector<HTMLElement>('.flg-data-grid-savebar');

    // The new row, filled as the crop draws it: a name, a day, the quantity; the status is the one `initNewRow` gives.
    root.querySelector<HTMLElement>('.flg-data-grid-toolbar button')!.click();
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await userEvent.type(cellEditorOf(root, 'Customer'), 'Lý Thu Trang');
    await userEvent.keyboard('{Enter}');
    const fresh = () => tableOf(root).querySelector<HTMLTableRowElement>('tr[data-new]')!;
    const freshCell = (caption: string) =>
      Array.from(fresh().cells)[
        Array.from(tableOf(root).tHead!.rows[0]!.cells).findIndex(
          (head) => head.textContent?.trim() === caption,
        )
      ] as HTMLElement;
    freshCell('Order date').click();
    await waitFor(() => expect(cellEditorOf(root, 'Order date')).toHaveFocus(), RENDER_UPDATE);
    await userEvent.type(cellEditorOf(root, 'Order date'), '13/11/2026');
    await userEvent.keyboard('{Enter}');
    freshCell('Qty').click();
    await waitFor(() => expect(cellEditorOf(root, 'Qty')).toHaveFocus(), RENDER_UPDATE);
    await userEvent.clear(cellEditorOf(root, 'Qty'));
    await userEvent.type(cellEditorOf(root, 'Qty'), '2');
    await userEvent.keyboard('{Enter}');

    // DH-1027 is marked for deletion.
    root.querySelector<HTMLElement>('button[aria-label="Delete DH-1027"]')!.click();

    // DH-1028: the day, then the status through its listbox.
    cellOf(root, 'DH-1028', 'Order date').click();
    await waitFor(() => expect(cellEditorOf(root, 'Order date')).toHaveFocus(), RENDER_UPDATE);
    await userEvent.clear(cellEditorOf(root, 'Order date'));
    await userEvent.type(cellEditorOf(root, 'Order date'), '06/11/2026');
    await userEvent.keyboard('{Enter}');
    cellOf(root, 'DH-1028', 'Status').click();
    await waitFor(() => expect(cellEditorOf(root, 'Status')).toHaveFocus(), RENDER_UPDATE);
    const status = cellEditorOf(root, 'Status');
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(
      () => expect(status.getAttribute('aria-expanded'), 'the listbox is open').toBe('true'),
      POPUP_SHOWN,
    );
    const listbox = document.querySelector<HTMLElement>(
      `#${status.getAttribute('aria-controls')}`,
    )!;
    const choice = Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (option) => option.textContent?.includes('Delivered'),
    )!;
    await userEvent.click(choice);
    await waitFor(
      () => expect(status.getAttribute('aria-expanded'), 'the listbox is closed').toBe('false'),
      POPUP_SHOWN,
    );
    // `Enter` on a closed Select opens its list again: `Tab` commits it, and `Esc` gives up the next cell's edit.
    await userEvent.keyboard('{Tab}');
    await waitFor(
      () => expect(cellEditorOf(root, 'Qty'), 'the next cell opened').toHaveFocus(),
      RENDER_UPDATE,
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(editedCell(root), 'the edit ended').toBeNull(), RENDER_UPDATE);
    // The crop draws no focus frame and no button of DH-1028's row: the focus leaves the grid (nothing is sent by
    // that in batch mode) and the pointer is off it.
    active().blur();
    if (real) await real.unhover(root);
    await waitFor(
      () => expect(root.matches(':focus-within'), 'the grid holds no focus').toBe(false),
      RENDER_UPDATE,
    );
    await expect(args.onSaving).not.toHaveBeenCalled();
    // The copy of the listbox fades in the cell of the status, and would be read as a part of it.
    await waitFor(
      () => expect(root.querySelector('[data-flg-leaving]'), 'the listbox has faded').toBeNull(),
      POPUP_SHOWN,
    );

    // The bar, the marks and the rows, as the crop draws them.
    await waitFor(
      () => expect(bar()?.textContent, 'the bar counts three rows').toContain('3 unsaved changes'),
      RENDER_UPDATE,
    );
    await expect(
      Array.from(bar()!.querySelectorAll('button'), (button) => button.textContent),
    ).toEqual(['Discard changes', 'Save changes']);
    await expect(fresh().textContent).toContain('(new)');
    await expect(freshCell('Customer').textContent).toBe('Lý Thu Trang');
    await expect(freshCell('Order date').textContent).toBe('13/11/2026');
    await expect(freshCell('Status').textContent).toBe('New');
    await expect(freshCell('Qty').textContent).toBe('2');
    await expect(freshCell('Total').textContent).toBe('—');
    const deleted = rowOf(root, 'DH-1027');
    await expect(deleted.hasAttribute('data-deleted')).toBe(true);
    await expect(getComputedStyle(cellOf(root, 'DH-1027', 'Customer')).textDecorationLine).toBe(
      'line-through',
    );
    await expect(
      getComputedStyle(deleted.querySelector<HTMLElement>('.flg-badge')!).textDecorationLine,
    ).toBe('line-through');
    await expect(
      getComputedStyle(deleted.querySelector<HTMLElement>('.flg-data-grid-actions')!)
        .textDecorationLine,
    ).toBe('none');
    await expect(root.querySelector('button[aria-label="Undo deleting DH-1027"]')).not.toBeNull();
    await expect(
      Array.from(rowOf(root, 'DH-1028').querySelectorAll('[data-changed]'), (cell) =>
        cell.textContent?.replace('changed', ''),
      ),
    ).toEqual(['06/11/2026', 'Delivered']);
    await expect(cellOf(root, 'DH-1028', 'Order date').textContent).toContain('changed');
    // The bar is joined to the frame: as wide as it, square where it meets it, and the add button gave way to Save.
    const frame = tableOf(root).parentElement!;
    await expect(bar()!.offsetWidth).toBe(frame.offsetWidth);
    await expect(getComputedStyle(frame).borderTopLeftRadius).toBe('0px');
    await expect(
      root.querySelector('.flg-data-grid-toolbar button')!.getAttribute('data-variant'),
    ).toBe('secondary');
    await expect(rowOf(root, 'DH-1030').offsetHeight).toBe(45);
    await expect(
      tableOf(root).querySelector(':focus, :focus-visible'),
      'no cell draws the focus frame',
    ).toBeNull();
    // The buttons sit in a box that is transparent at rest (Edit and Delete show on hover and focus only).
    await expect(
      getComputedStyle(
        root.querySelector<HTMLElement>('button[aria-label="Delete DH-1028"]')!.parentElement!,
      ).opacity,
      'DH-1028 shows no Delete button',
    ).toBe('0');
    await noTitleIsCut(canvasElement);
  },
};

/**
 * The marks of batch mode in a pinned column, with the grid scrolled sideways (spec phase 6 §4.4): a pinned cell is solid
 * while content is under it, and the wash of a new row, of a changed cell, of a deleted row and the colour of an editor
 * are layered over that solid colour, so a mark does not vanish from the column that stays. A cell with no mark has no
 * layer. The browser decides what the layers compose to, so this is run in the three engines.
 */
export const BatchPinnedMarks: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ width: 620 }}>
      <DataGrid
        data={E2_ORDERS}
        rowKey="id"
        columns={E2_COLUMNS.map((column) =>
          'field' in column && column.field === 'customer'
            ? { ...column, pinned: 'left' as const }
            : column,
        )}
        aria-label="Orders"
        locale="vi-VN"
        paging={false}
        editing={{ mode: 'batch', allowAdding: true, allowDeleting: true }}
        initNewRow={() => ({ status: 'new' as const })}
        onSaving={() => {}}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const real = await realUserEvent();
    if (real) await real.unhover(root);
    const frame = tableOf(root).parentElement!;

    // A new row with a name, a changed cell and a deleted row, all in the pinned column.
    root.querySelector<HTMLElement>('.flg-data-grid-toolbar button')!.click();
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await userEvent.type(cellEditorOf(root, 'Customer'), 'Lý Thu Trang');
    await userEvent.keyboard('{Enter}');
    cellOf(root, 'DH-1028', 'Customer').click();
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);
    await userEvent.clear(cellEditorOf(root, 'Customer'));
    await userEvent.type(cellEditorOf(root, 'Customer'), 'Một tên khác');
    await userEvent.keyboard('{Enter}');
    root.querySelector<HTMLElement>('button[aria-label="Delete DH-1027"]')!.click();
    // And an editor open in a pinned cell.
    cellOf(root, 'DH-1029', 'Customer').click();
    await waitFor(() => expect(cellEditorOf(root, 'Customer')).toHaveFocus(), RENDER_UPDATE);

    frame.scrollLeft = 200;
    await waitFor(
      () =>
        expect(
          frame.hasAttribute('data-scrolled-left'),
          `data-scrolled-left (scrollLeft ${frame.scrollLeft} of ${frame.scrollWidth - frame.clientWidth})`,
        ).toBe(true),
      SCROLL_EVENT,
    );

    const layers = (cell: HTMLElement) => getComputedStyle(cell).backgroundImage;
    const fresh = tableOf(root).querySelector<HTMLTableRowElement>('tr[data-new]')!;
    const pinnedOf = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-pinned="left"]')!;
    await expect(pinnedOf(fresh).textContent).toContain('Lý Thu Trang');
    await expect(layers(pinnedOf(fresh)), 'the new row').toContain('linear-gradient');
    await expect(layers(cellOf(root, 'DH-1028', 'Customer')), 'the changed cell').toContain(
      'linear-gradient',
    );
    await expect(
      cellOf(root, 'DH-1028', 'Customer').hasAttribute('data-changed'),
      'the cell is marked',
    ).toBe(true);
    await expect(layers(pinnedOf(rowOf(root, 'DH-1027'))), 'the deleted row').toContain(
      'linear-gradient',
    );
    await expect(layers(cellOf(root, 'DH-1029', 'Customer')), 'the editor cell').toContain(
      'linear-gradient',
    );
    // A pinned cell with no mark is the solid colour alone.
    await expect(layers(cellOf(root, 'DH-1030', 'Customer')), 'a cell with no mark').toBe('none');
  },
};

/**
 * The rows of EF1 (spec phase 6 §4.3 EF1, mockup question EF): DH-1026 to DH-1030 with an assignee, a channel and a note.
 * The names, dates and figures are the mockup's; the words are English.
 */
interface FormOrder {
  id: string;
  customer: string;
  assignee: string;
  date: string;
  status: 'new' | 'processing' | 'delivered' | 'cancelled';
  channel: string;
  qty: number;
  total: number;
  note: string;
}

const FORM_ORDERS: readonly FormOrder[] = [
  ['DH-1026', 'Nhà sách Đông A', 'nguyen', '2026-11-04', 'delivered', 'Store', 40, 32400000, ''],
  ['DH-1027', 'Phạm Gia Bảo', 'vo', '2026-11-05', 'cancelled', 'Website', 1, 890000, ''],
  [
    'DH-1028',
    'Cà phê Sương Sớm',
    'le',
    '2026-11-05',
    'processing',
    'Website',
    25,
    9750000,
    'Giao trước 10h sáng, gọi trước khi đến.',
  ],
  ['DH-1029', 'Hoàng Đức Long', 'vo', '2026-11-06', 'delivered', 'Store', 3, 2100000, ''],
  ['DH-1030', 'Công ty Thịnh Vượng', 'nguyen', '2026-11-07', 'new', 'Phone', 60, 54000000, ''],
].map(([id, customer, assignee, date, status, channel, qty, total, note]) => ({
  id: id as string,
  customer: customer as string,
  assignee: assignee as string,
  date: date as string,
  status: status as FormOrder['status'],
  channel: channel as string,
  qty: qty as number,
  total: total as number,
  note: note as string,
}));

const PEOPLE = [
  { value: 'nguyen', text: 'Nguyễn Minh Anh', initials: 'MA' },
  { value: 'vo', text: 'Võ Thị Lan', initials: 'VL' },
  { value: 'le', text: 'Lê Quang Huy', initials: 'QH' },
];
const personOf = (value: string) => PEOPLE.find((person) => person.value === value)!;

/** The channels the rows of EF1 hold: EF1 draws the Channel as a Select, so the column has a lookup of them. */
const CHANNEL_ITEMS = ['Store', 'Website', 'Phone'].map((channel) => ({
  value: channel,
  text: channel,
}));

/** EF1's columns: the Assignee is an Avatar and a name, and its editor a Select of them; the note is hidden and a Textarea in the form. */
const FORM_COLUMNS: DataGridColumn<FormOrder>[] = [
  { field: 'id', caption: 'Order', rowHeader: true, width: 110, allowEditing: false },
  {
    field: 'customer',
    caption: 'Customer',
    width: 200,
    validationRules: [{ type: 'required' }],
  },
  {
    field: 'assignee',
    caption: 'Assignee',
    width: 200,
    cell: ({ value }) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <Avatar size="sm" alt="" fallback={personOf(value).initials} />
        {personOf(value).text}
      </span>
    ),
    editor: ({ value, setValue, label, size, invalid, errorId }) => (
      <Select
        aria-label={label}
        size={size}
        invalid={invalid}
        aria-describedby={errorId}
        value={value}
        onValueChange={(next) => setValue(next)}
      >
        {PEOPLE.map((person) => (
          <SelectItem key={person.value} value={person.value} textValue={person.text}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Avatar size="sm" alt="" fallback={person.initials} />
              {person.text}
            </span>
          </SelectItem>
        ))}
      </Select>
    ),
  },
  { field: 'date', caption: 'Order date', dataType: 'date', width: 150 },
  {
    field: 'status',
    caption: 'Status',
    width: 140,
    lookup: { items: STATUS_ITEMS, valueField: 'value', displayField: 'text' },
    cell: ({ value }) => <Badge variant={E2_BADGES[value].variant}>{E2_BADGES[value].text}</Badge>,
  },
  {
    field: 'channel',
    caption: 'Channel',
    width: 130,
    lookup: { items: CHANNEL_ITEMS, valueField: 'value', displayField: 'text' },
  },
  { field: 'qty', caption: 'Qty', dataType: 'number', width: 100 },
  {
    field: 'total',
    caption: 'Total',
    dataType: 'number',
    width: 150,
    allowEditing: false,
    format: { style: 'currency', currency: 'VND', maximumFractionDigits: 0 },
  },
  { field: 'note', caption: 'Note', width: 200, multiline: true, visible: false },
];

/** The grid of EF1, in a card of 1332px (its frame is the 1312px of the mockup), with the 10px of padding the mockup gives it. */
const FormGrid = ({
  width = 1332,
  ...props
}: Partial<DataGridProps<FormOrder>> & { width?: number | string }) => (
  <div style={{ width }}>
    <style>{'.ef-look .flg-table-frame { scrollbar-width: none; }'}</style>
    <Card className="ef-look" style={{ padding: 10 }}>
      <DataGrid
        data={FORM_ORDERS}
        rowKey="id"
        columns={FORM_COLUMNS}
        aria-label="Orders"
        locale="vi-VN"
        paging={false}
        editing={{ mode: 'form', allowDeleting: true }}
        onSaving={() => {}}
        {...props}
      />
    </Card>
  </div>
);

const formOf = (root: HTMLElement) =>
  tableOf(root).querySelector<HTMLFormElement>('form.flg-data-grid-form')!;
const fieldOf = (root: HTMLElement, column: string) =>
  formOf(root).querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const controlOf = (root: HTMLElement, column: string) =>
  fieldOf(root, column).querySelector<HTMLElement>('input, textarea, [role="combobox"]')!;

/**
 * Form mode with real keys (spec phase 6 §3.6, §6.3 "Chế độ form"): `Enter` on a cell opens the form and the first
 * editable field has the focus; `Tab` goes through the fields in the order of the columns, then Cancel and Save;
 * `Enter` in a field submits it (one `onSaving`) and the focus is in the grid after the form goes; `Esc` gives it up and
 * the focus is in the grid too, never on the page. What a burst of keys does is not counted.
 */
export const FormKeys: Story = {
  tags: ['no-visual'],
  args: { onSaving: fn() },
  render: ({ onSaving }) => (
    <FormGrid onSaving={onSaving as DataGridProps<FormOrder>['onSaving']} />
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const table = tableOf(root);
    await real.unhover(root);
    const inGrid = () =>
      expect(table.contains(active()), 'the focus is in the grid, not on the page').toBe(true);
    const formGone = () => expect(table.querySelector('form'), 'the form went').toBeNull();

    // `Enter` on a cell opens the form, with the focus on the first field.
    await real.click(cellOf(root, 'DH-1029', 'Customer'));
    await waitFor(() => expect(active()).toBe(cellOf(root, 'DH-1029', 'Customer')), RENDER_UPDATE);
    await real.keyboard('{Enter}');
    await waitFor(() => expect(formOf(root), 'the form opened').not.toBeNull(), RENDER_UPDATE);
    await waitFor(
      () => expect(controlOf(root, 'customer'), 'the first field has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );

    // `Tab` goes through the fields in the order of the columns, then the two buttons.
    const seen: string[] = [];
    for (let step = 0; step < 24 && !seen.includes('Save'); step++) {
      const at = active();
      const name = at.closest('[data-column]')?.getAttribute('data-column') ?? at.textContent ?? '';
      if (seen.at(-1) !== name) seen.push(name);
      if (name !== 'Save') await real.tab();
    }
    await expect(seen).toEqual([
      'customer',
      'assignee',
      'date',
      'status',
      'channel',
      'qty',
      'note',
      'Cancel',
      'Save',
    ]);

    // `Enter` in a field submits the form: one `onSaving`, the form goes, the focus is in the grid.
    controlOf(root, 'customer').focus();
    await real.fill(controlOf(root, 'customer'), 'Nguyễn Văn Hoa');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(saved, 'one onSaving').toHaveBeenCalledTimes(1), RENDER_UPDATE);
    const [changes] = saved.mock.calls[0] as [{ type: string; key: string; data: object }[]];
    await expect(changes).toMatchObject([
      { type: 'update', key: 'DH-1029', data: { customer: 'Nguyễn Văn Hoa' } },
    ]);
    await waitFor(formGone, RENDER_UPDATE);
    await waitFor(inGrid, RENDER_UPDATE);

    // `Esc` gives a form up and sends nothing; the focus is in the grid.
    await real.click(cellOf(root, 'DH-1030', 'Customer'));
    await real.keyboard('{Enter}');
    await waitFor(() => expect(controlOf(root, 'customer')).toHaveFocus(), RENDER_UPDATE);
    await real.keyboard('{Escape}');
    await waitFor(formGone, RENDER_UPDATE);
    await waitFor(inGrid, RENDER_UPDATE);
    await expect(saved, 'giving up sends nothing').toHaveBeenCalledTimes(1);
  },
};

/**
 * `Esc` in the form, with the calendar of a date field open (spec phase 6 §6.3 "Chế độ form"): the calendar takes the
 * first `Esc` and the form stays; the second gives the form up and sends nothing. The calendar is opened by the keys of
 * the field (`Alt+ArrowDown`), and the story waits for it to be gone between the two presses.
 */
export const FormDateEsc: Story = {
  tags: ['no-visual'],
  args: { onSaving: fn() },
  render: ({ onSaving }) => (
    <FormGrid onSaving={onSaving as DataGridProps<FormOrder>['onSaving']} />
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    await real.unhover(root);
    await real.click(editButton(root, 'DH-1028'));
    await waitFor(() => expect(formOf(root), 'the form opened').not.toBeNull(), RENDER_UPDATE);
    await waitFor(() => expect(controlOf(root, 'customer')).toHaveFocus(), RENDER_UPDATE);

    // The Order date field: its calendar opens with the keys of the field.
    const date = controlOf(root, 'date');
    const calendar = fieldOf(root, 'date').querySelector<HTMLElement>(
      '[aria-label="Choose date"]',
    )!;
    date.focus();
    await real.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(
      () => expect(calendar.getAttribute('aria-expanded'), 'the calendar is open').toBe('true'),
      POPUP_SHOWN,
    );

    // The first `Esc` closes the calendar only: the form stays.
    await real.keyboard('{Escape}');
    await waitFor(
      () => expect(calendar.getAttribute('aria-expanded'), 'the calendar is closed').toBe('false'),
      POPUP_SHOWN,
    );
    await expect(formOf(root), 'the first Esc only closed the calendar').not.toBeNull();

    // The second `Esc` gives the form up, and nothing was sent.
    await real.keyboard('{Escape}');
    await waitFor(
      () => expect(tableOf(root).querySelector('form'), 'the form went').toBeNull(),
      RENDER_UPDATE,
    );
    await expect(saved, 'giving up sends nothing').not.toHaveBeenCalled();
  },
};

/**
 * The card sticks to the left of what the frame shows (spec phase 6 §3.7 "Nội dung trải cả hàng", §7 layer 2): with
 * columns wider than the frame and the frame scrolled sideways, the form is in sight and no wider than the frame, and
 * opening it does not scroll the frame.
 */
export const FormScrolled: Story = {
  tags: ['no-visual'],
  render: () => <FormGrid width={620} />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const frame = tableOf(root).parentElement!;
    editButton(root, 'DH-1028').click();
    await waitFor(() => expect(formOf(root), 'the form opened').not.toBeNull(), RENDER_UPDATE);
    await expect(frame.scrollWidth, 'the columns are wider than the frame').toBeGreaterThan(
      frame.clientWidth,
    );
    frame.scrollLeft = 300;
    await waitFor(
      () => expect(frame.scrollLeft, 'the frame is scrolled').toBeGreaterThan(0),
      SCROLL_EVENT,
    );
    const left = frame.scrollLeft;
    const inSight = () => {
      const card = formOf(root).getBoundingClientRect();
      const shown = frame.getBoundingClientRect();
      return card.left >= shown.left - 1 && card.right <= shown.right + 1;
    };
    await waitFor(
      () => expect(inSight(), 'the card is inside what the frame shows').toBe(true),
      SCROLL_EVENT,
    );
    await expect(formOf(root).offsetWidth).toBeLessThanOrEqual(frame.clientWidth);
    await expect(frame.scrollLeft, 'opening or sticking scrolled nothing').toBe(left);
  },
};

/**
 * One column of fields below 480px of card width, two at or above (spec phase 6 §4.3 EF1 "Lưới trường", the one
 * container query boundary): two grids with frames of 440px and 560px.
 */
export const FormContainer: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <FormGrid width={440} aria-label="Narrow" />
      <FormGrid width={560} aria-label="Wide" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const roots = Array.from(canvasElement.querySelectorAll<HTMLElement>('.flg-data-grid'));
    await expect(roots).toHaveLength(2);
    const [narrow, wide] = roots as [HTMLElement, HTMLElement];
    // Two forms on a page are two landmarks: each is about its own row, so they have different names.
    editButton(narrow, 'DH-1028').click();
    editButton(wide, 'DH-1029').click();
    await waitFor(
      () => expect(canvasElement.querySelectorAll('form.flg-data-grid-form')).toHaveLength(2),
      RENDER_UPDATE,
    );
    const tracks = (root: HTMLElement) =>
      getComputedStyle(formOf(root).querySelector('.flg-data-grid-form-fields')!)
        .gridTemplateColumns.split(' ')
        .filter((track) => track !== '').length;
    await expect(formOf(narrow).offsetWidth, 'the narrow card is under 480px').toBeLessThan(480);
    await expect(formOf(wide).offsetWidth, 'the wide card is 480px or more').toBeGreaterThanOrEqual(
      480,
    );
    await expect(tracks(narrow)).toBe(1);
    await expect(tracks(wide)).toBe(2);
  },
};

/**
 * EF1, crop a (spec phase 6 §4.3 EF1): DH-1028's form in the place of its row: the title and the hint, two columns of
 * Fields in the order of the grid's columns (Order and Total as text, Customer focused, Assignee a Select of Avatars,
 * Note a Textarea across both columns, though its column is hidden), Cancel and Save; the other rows show Edit and Delete
 * always. Not as in the mockup: the words are English, the caret is not drawn, the columns have fixed widths and the action
 * column is 72px and last (the form's own card does not depend on them), and rows are 45px (OQ 1).
 */
export const EditForm: Story = {
  tags: ['viewport-1440x900'],
  render: () => <FormGrid />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const real = await realUserEvent();
    if (real) await real.unhover(root);
    editButton(root, 'DH-1028').click();
    await waitFor(
      () => expect(controlOf(root, 'customer'), 'Customer has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );
    const form = formOf(root);
    await expect(form.querySelector('.flg-data-grid-form-title')!.textContent).toBe('Edit DH-1028');
    await expect(form.querySelector('.flg-data-grid-form-hint')!.textContent).toBe(
      'Fields marked * are required.',
    );
    await expect(
      Array.from(
        form.querySelectorAll('.flg-data-grid-form-fields > .flg-field > .flg-field-label'),
        (label) => label.textContent,
      ),
    ).toEqual([
      'Order',
      'Customer*',
      'Assignee',
      'Order date',
      'Status',
      'Channel',
      'Qty',
      'Total',
      'Note',
    ]);
    await expect(
      Array.from(form.querySelectorAll('.flg-data-grid-form-static'), (item) => item.textContent),
    ).toEqual(['DH-1028', expect.stringContaining('9.750.000')]);
    await expect((controlOf(root, 'customer') as HTMLInputElement).value).toBe('Cà phê Sương Sớm');
    await expect(controlOf(root, 'assignee').textContent).toContain('Lê Quang Huy');
    await expect((controlOf(root, 'date') as HTMLInputElement).value).toBe('05/11/2026');
    await expect(controlOf(root, 'status').textContent).toContain('Processing');
    await expect(controlOf(root, 'channel').getAttribute('role'), 'Channel is a Select').toBe(
      'combobox',
    );
    await expect(controlOf(root, 'channel').textContent).toContain('Website');
    await expect((controlOf(root, 'qty') as HTMLInputElement).value).toBe('25');
    await expect((controlOf(root, 'note') as HTMLTextAreaElement).value).toBe(
      'Giao trước 10h sáng, gọi trước khi đến.',
    );
    await expect(controlOf(root, 'note').tagName).toBe('TEXTAREA');
    await expect(fieldOf(root, 'note').getAttribute('data-span')).toBe('2');
    // Two columns, and the buttons at the end.
    await expect(
      getComputedStyle(form.querySelector('.flg-data-grid-form-fields')!)
        .gridTemplateColumns.split(' ')
        .filter((track) => track !== '').length,
    ).toBe(2);
    await expect(
      Array.from(
        form.querySelectorAll('.flg-data-grid-form-foot button'),
        (button) => button.textContent,
      ),
    ).toEqual(['Cancel', 'Save']);
    // The other rows show Edit and Delete at rest, and the form stands where its row was.
    await expect(tableOf(root).querySelector('tr[data-editing]')).toBe(form.closest('tr'));
    for (const order of ['DH-1026', 'DH-1027', 'DH-1029', 'DH-1030']) {
      const buttons = editButton(root, order).parentElement!;
      await expect(getComputedStyle(buttons).opacity, `${order} shows its buttons`).toBe('1');
      await expect(root.querySelector(`button[aria-label="Delete ${order}"]`)).not.toBeNull();
    }
    await expect(form.offsetWidth).toBeLessThanOrEqual(tableOf(root).parentElement!.clientWidth);
    await noTitleIsCut(canvasElement);
  },
};

// ---- Popup mode (EF1 (b)) ----

/** The Dialog of the grid in popup mode: one `dialog` of the library, a child of the grid's root. */
const popupOf = (root: HTMLElement) =>
  root.querySelector<HTMLDialogElement>(
    'dialog.flg-dialog[data-kind="dialog"]:not([role="alertdialog"])',
  )!;
const popupField = (root: HTMLElement, column: string) =>
  popupOf(root).querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const popupControl = (root: HTMLElement, column: string) =>
  popupField(root, column).querySelector<HTMLElement>('input, textarea, [role="combobox"]')!;
const popupIsOpen = (root: HTMLElement) => popupOf(root).open;
/** A Dialog fades in (up to ten seconds on that WebKit): the wait for it says what it waits for. */
const DIALOG_SHOWN = { timeout: 10000 };

/** EF1's grid with `editing.mode: 'popup'`; the card is as wide as the stage less its padding. */
const PopupGrid = ({
  popup,
  width = 1216,
  ...props
}: Partial<DataGridProps<FormOrder>> & {
  popup?: { movable?: boolean };
  width?: number | string;
}) => <FormGrid width={width} editing={{ mode: 'popup', allowDeleting: true, popup }} {...props} />;

/**
 * Popup mode with real keys (spec phase 6 §3.6, §6.3 "Popup"): `Enter` on a cell opens the Dialog and the first editable
 * field has the focus; `Tab` goes through the fields in the order of the columns, then Cancel and Save; a press on the
 * frame around the panel does not close it; `Enter` in a field submits it (one `onSaving`) and the focus goes back to the
 * cell that opened it; `Esc` gives it up the same way. What a burst of keys does is not counted.
 */
export const PopupKeys: Story = {
  tags: ['no-visual'],
  args: { onSaving: fn() },
  parameters: { stage: 'viewport' },
  render: ({ onSaving }) => (
    <PopupGrid onSaving={onSaving as DataGridProps<FormOrder>['onSaving']} />
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    await real.unhover(root);
    const opened = () =>
      waitFor(() => expect(popupIsOpen(root), 'the Dialog opened').toBe(true), DIALOG_SHOWN);
    const closed = () =>
      waitFor(() => expect(popupIsOpen(root), 'the Dialog closed').toBe(false), DIALOG_SHOWN);

    // `Enter` on a cell opens the Dialog, with the focus on the first field.
    const opener = cellOf(root, 'DH-1029', 'Customer');
    await real.click(opener);
    await waitFor(() => expect(active()).toBe(opener), RENDER_UPDATE);
    await real.keyboard('{Enter}');
    await opened();
    await waitFor(
      () => expect(popupControl(root, 'customer'), 'the first field has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );

    // `Tab` goes through the fields in the order of the columns, then the two buttons.
    const seen: string[] = [];
    for (let step = 0; step < 24 && !seen.includes('Save'); step++) {
      const at = active();
      const name = at.closest('[data-column]')?.getAttribute('data-column') ?? at.textContent ?? '';
      if (seen.at(-1) !== name) seen.push(name);
      if (name !== 'Save') await real.tab();
    }
    await expect(seen).toEqual([
      'customer',
      'assignee',
      'date',
      'status',
      'channel',
      'qty',
      'note',
      'Cancel',
      'Save',
    ]);

    // A press on the frame around the panel does not close it.
    await real.click(popupOf(root), { position: { x: 4, y: 4 } } as Record<string, unknown>);
    await expect(popupIsOpen(root), 'a press outside closes nothing').toBe(true);

    // `Enter` in a field submits the Dialog: one `onSaving`, the Dialog goes, the focus is back on the cell.
    popupControl(root, 'customer').focus();
    await real.fill(popupControl(root, 'customer'), 'Nguyễn Văn Hoa');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(saved, 'one onSaving').toHaveBeenCalledTimes(1), RENDER_UPDATE);
    const [changes] = saved.mock.calls[0] as [{ type: string; key: string; data: object }[]];
    await expect(changes).toMatchObject([
      { type: 'update', key: 'DH-1029', data: { customer: 'Nguyễn Văn Hoa' } },
    ]);
    await closed();
    await waitFor(
      () => expect(active(), 'the focus is back on its cell').toBe(opener),
      RENDER_UPDATE,
    );

    // `Esc` gives it up and sends nothing; the focus is back on the cell that opened it.
    const second = cellOf(root, 'DH-1030', 'Customer');
    await real.click(second);
    await real.keyboard('{Enter}');
    await opened();
    await waitFor(() => expect(popupControl(root, 'customer')).toHaveFocus(), RENDER_UPDATE);
    await real.keyboard('{Escape}');
    await closed();
    await waitFor(
      () => expect(active(), 'the focus is back on its cell').toBe(second),
      RENDER_UPDATE,
    );
    await expect(saved, 'giving up sends nothing').toHaveBeenCalledTimes(1);

    // Edit opens it too, and the focus goes back to Edit (which stays drawn in this mode).
    const edit = editButton(root, 'DH-1028');
    edit.focus();
    await real.keyboard('{Enter}');
    await opened();
    await real.keyboard('{Escape}');
    await closed();
    await waitFor(() => expect(active(), 'the focus is back on Edit').toBe(edit), RENDER_UPDATE);
  },
};

/**
 * `Esc` in the popup, with a Select's list open (spec phase 6 §6.3 "Popup"): the first `Esc` closes the list and the
 * Dialog stays, with the focus on the Select's trigger; the second closes the Dialog and sends nothing. The story waits
 * for the list to be gone between the two presses.
 */
export const PopupSelectEsc: Story = {
  tags: ['no-visual'],
  args: { onSaving: fn() },
  parameters: { stage: 'viewport' },
  render: ({ onSaving }) => (
    <PopupGrid onSaving={onSaving as DataGridProps<FormOrder>['onSaving']} />
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    await real.unhover(root);
    await real.click(editButton(root, 'DH-1028'));
    await waitFor(() => expect(popupIsOpen(root), 'the Dialog opened').toBe(true), DIALOG_SHOWN);
    await waitFor(() => expect(popupControl(root, 'customer')).toHaveFocus(), RENDER_UPDATE);

    // The Select of the status: its list opens with a press on the trigger.
    const status = popupControl(root, 'status');
    await real.click(status);
    await waitFor(
      () => expect(status.getAttribute('aria-expanded'), 'the list is open').toBe('true'),
      POPUP_SHOWN,
    );

    // The first `Esc` closes the list only: the Dialog stays and the trigger has the focus.
    await real.keyboard('{Escape}');
    await waitFor(
      () => expect(status.getAttribute('aria-expanded'), 'the list is closed').toBe('false'),
      POPUP_SHOWN,
    );
    await expect(popupIsOpen(root), 'the first Esc only closed the list').toBe(true);
    await waitFor(() => expect(status, 'the trigger has the focus').toHaveFocus(), RENDER_UPDATE);

    // The second `Esc` closes the Dialog, and nothing was sent.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(popupIsOpen(root), 'the Dialog closed').toBe(false), DIALOG_SHOWN);
    await expect(saved, 'giving up sends nothing').not.toHaveBeenCalled();
  },
};

/**
 * `Esc` in the popup, with the calendar of a date field open (spec phase 6 §6.3 "Popup"), as `PopupSelectEsc` does for
 * a list: the first `Esc` closes the calendar and the Dialog stays; the second closes the Dialog and sends nothing.
 */
export const PopupDateEsc: Story = {
  tags: ['no-visual'],
  args: { onSaving: fn() },
  parameters: { stage: 'viewport' },
  render: ({ onSaving }) => (
    <PopupGrid onSaving={onSaving as DataGridProps<FormOrder>['onSaving']} />
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    await real.unhover(root);
    await real.click(editButton(root, 'DH-1028'));
    await waitFor(() => expect(popupIsOpen(root), 'the Dialog opened').toBe(true), DIALOG_SHOWN);
    await waitFor(() => expect(popupControl(root, 'customer')).toHaveFocus(), RENDER_UPDATE);

    const date = popupControl(root, 'date');
    const calendar = popupField(root, 'date').querySelector<HTMLElement>(
      '[aria-label="Choose date"]',
    )!;
    date.focus();
    await real.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(
      () => expect(calendar.getAttribute('aria-expanded'), 'the calendar is open').toBe('true'),
      POPUP_SHOWN,
    );

    // The first `Esc` closes the calendar only: the Dialog stays.
    await real.keyboard('{Escape}');
    await waitFor(
      () => expect(calendar.getAttribute('aria-expanded'), 'the calendar is closed').toBe('false'),
      POPUP_SHOWN,
    );
    await expect(popupIsOpen(root), 'the first Esc only closed the calendar').toBe(true);

    // The second `Esc` closes the Dialog, and nothing was sent.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(popupIsOpen(root), 'the Dialog closed').toBe(false), DIALOG_SHOWN);
    await expect(saved, 'giving up sends nothing').not.toHaveBeenCalled();
  },
};

/**
 * `editing.popup.movable` (spec phase 6 §6.3): on a wide screen the Dialog is dragged by its header, as any movable
 * Dialog is.
 */
export const PopupMovable: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'viewport' },
  render: () => <PopupGrid popup={{ movable: true }} />,
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await withViewport(async (viewport) => {
      await viewport.set(1280, 720);
      const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
      await real.unhover(root);
      editButton(root, 'DH-1028').click();
      await waitFor(() => expect(popupIsOpen(root), 'the Dialog opened').toBe(true), DIALOG_SHOWN);
      const dialog = popupOf(root);
      const panel = dialog.querySelector<HTMLElement>('.flg-dialog-panel')!;
      const header = panel.querySelector<HTMLElement>('.flg-dialog-header')!;
      await expect(header, 'the header has its grip').toHaveAttribute('data-movable');
      // Once it has faded in, where it stands is where it is dragged from.
      await waitFor(
        () => expect(getComputedStyle(panel).opacity, 'the panel has faded in').toBe('1'),
        DIALOG_SHOWN,
      );
      const before = panel.getBoundingClientRect();
      const grab = header.getBoundingClientRect();
      await real.dragAndDrop(header, dialog, {
        targetPosition: { x: grab.left + grab.width / 2 + 120, y: grab.top + grab.height / 2 + 60 },
      });
      await waitFor(() => {
        const now = panel.getBoundingClientRect();
        expect(Math.abs(now.left - (before.left + 120)), 'it moved right').toBeLessThanOrEqual(1);
        expect(Math.abs(now.top - (before.top + 60)), 'it moved down').toBeLessThanOrEqual(1);
      }, DIALOG_SHOWN);
      await expect(popupIsOpen(root), 'a drag does not close it').toBe(true);
    });
  },
};

/**
 * What both look stories of the popup draw: the Dialog open for DH-1028, its fields and values, and the first focus: on
 * Customer, or on the title when the Dialog is full screen on a phone (a field would bring up the keyboard).
 */
async function popupIsDrawn(
  root: HTMLElement,
  canvasElement: HTMLElement,
  first: 'customer' | 'title' = 'customer',
) {
  await waitFor(
    () =>
      first === 'title'
        ? expect(
            popupOf(root).querySelector('.flg-card-title'),
            'the title has the focus',
          ).toHaveFocus()
        : expect(popupControl(root, 'customer'), 'Customer has the focus').toHaveFocus(),
    DIALOG_SHOWN,
  );
  if (first === 'title') {
    await expect(
      popupOf(root).querySelector('.flg-data-grid-form-fields :focus'),
      'no field shows a focus frame',
    ).toBeNull();
  }
  const dialog = popupOf(root);
  const panel = dialog.querySelector<HTMLElement>('.flg-dialog-panel')!;
  await expect(dialog.getAttribute('role'), 'a dialog, not an alert dialog').toBeNull();
  await expect(panel.querySelector('.flg-card-header')?.textContent).toContain('Edit DH-1028');
  await expect(panel.querySelector('.flg-card-header')?.textContent).toContain(
    'Fields marked * are required.',
  );
  await expect(
    Array.from(
      dialog.querySelectorAll('.flg-data-grid-form-fields > .flg-field > .flg-field-label'),
      (label) => label.textContent,
    ),
  ).toEqual([
    'Order',
    'Customer*',
    'Assignee',
    'Order date',
    'Status',
    'Channel',
    'Qty',
    'Total',
    'Note',
  ]);
  await expect(
    Array.from(dialog.querySelectorAll('.flg-data-grid-form-static'), (item) => item.textContent),
  ).toEqual(['DH-1028', expect.stringContaining('9.750.000')]);
  await expect((popupControl(root, 'customer') as HTMLInputElement).value).toBe('Cà phê Sương Sớm');
  await expect(popupControl(root, 'assignee').textContent).toContain('Lê Quang Huy');
  await expect((popupControl(root, 'date') as HTMLInputElement).value).toBe('05/11/2026');
  await expect(popupControl(root, 'status').textContent).toContain('Processing');
  await expect(popupControl(root, 'channel').getAttribute('role'), 'Channel is a Select').toBe(
    'combobox',
  );
  await expect(popupControl(root, 'channel').textContent).toContain('Website');
  await expect((popupControl(root, 'qty') as HTMLInputElement).value).toBe('25');
  await expect((popupControl(root, 'note') as HTMLTextAreaElement).value).toBe(
    'Giao trước 10h sáng, gọi trước khi đến.',
  );
  await expect(popupControl(root, 'note').tagName).toBe('TEXTAREA');
  await expect(
    Array.from(dialog.querySelectorAll('.flg-card-footer button'), (button) => button.textContent),
  ).toEqual(['Cancel', 'Save']);
  // The panel is inside the viewport the stage is as big as, so the shot has it whole.
  const box = panel.getBoundingClientRect();
  await expect(box.top).toBeGreaterThanOrEqual(0);
  await expect(box.bottom).toBeLessThanOrEqual(window.innerHeight + 1);
  await expect(box.left).toBeGreaterThanOrEqual(0);
  await expect(box.right).toBeLessThanOrEqual(window.innerWidth + 1);
  await noTitleIsCut(canvasElement);
  return panel;
}

/**
 * `addRow()` in popup mode in a virtual grid of 200 rows, in a real engine (spec phase 6 §6.3 "Popup"): the Dialog opens
 * with the grid as it was. The new row is not brought into the window, so the scroll of the frame does not move, and the
 * place of the keyboard stays on its cell; after Cancel the scroll and the place are the same.
 */
export const PopupAddKeepsPlace: Story = {
  tags: ['no-visual'],
  args: {
    data: LONG_ORDERS,
    columns: LONG_COLUMNS,
    scrolling: 'virtual',
    height: 360,
    editing: { mode: 'popup', allowAdding: true, newRowPosition: 'last' },
    onSaving: fn(),
  },
  parameters: { stage: 'viewport' },
  render: (args) => <VirtualAdder {...args} />,
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const saved = args.onSaving as ReturnType<typeof fn>;
    const table = tableOf(root);
    const frame = table.parentElement!;
    const drawn = () =>
      Array.from(table.tBodies[0]!.rows).filter((row) =>
        row.classList.contains('flg-data-grid-row'),
      );
    const nameOfRow = (row: HTMLTableRowElement) => row.cells[0]!.textContent!.trim();
    /** The cell that holds the place of the keyboard: the one tab stop of the body. */
    const place = () => table.tBodies[0]!.querySelector<HTMLElement>('[tabindex="0"]');
    await real.unhover(root);

    // The grid is scrolled to the middle, and a cell of a row in the frame is the place.
    frame.scrollTop = 100 * 45;
    await waitFor(
      () =>
        expect(
          drawn().some((row) => nameOfRow(row) === 'DH-105'),
          'the window moved',
        ).toBe(true),
      RENDER_UPDATE,
    );
    const middle = drawn().find((row) => nameOfRow(row) === 'DH-105')!;
    await real.click(middle.cells[1]!);
    await waitFor(
      () => expect(place(), 'the cell is the place').toBe(middle.cells[1]),
      RENDER_UPDATE,
    );
    // The scroll is still while the story reads it: one frame on, it is the same.
    await new Promise((done) => setTimeout(done, 300));
    const before = frame.scrollTop;
    await expect(before, 'the frame is in the middle').toBeGreaterThan(1000);

    // `addRow()` opens the Dialog and nothing else moves.
    await real.click(canvasElement.querySelector<HTMLElement>('button')!);
    await waitFor(() => expect(popupIsOpen(root), 'the Dialog opened').toBe(true), DIALOG_SHOWN);
    await waitFor(
      () => expect(popupOf(root).textContent, 'it is the form of a new row').toContain('New row'),
      RENDER_UPDATE,
    );
    await new Promise((done) => setTimeout(done, 500));
    await expect(frame.scrollTop, 'the grid did not scroll to the new row').toBe(before);
    await expect(place(), 'the place did not move').toBe(middle.cells[1]);

    // Cancel drops the row; the scroll and the place are as before.
    const cancel = Array.from(popupOf(root).querySelectorAll('button')).find(
      (button) => button.textContent === 'Cancel',
    )!;
    await real.click(cancel);
    await waitFor(() => expect(popupIsOpen(root), 'the Dialog closed').toBe(false), DIALOG_SHOWN);
    await waitFor(
      () => expect(table.querySelector('tr[data-new]'), 'the new row went').toBeNull(),
      RENDER_UPDATE,
    );
    await new Promise((done) => setTimeout(done, 300));
    await expect(frame.scrollTop, 'the scroll is as before').toBe(before);
    await expect(place(), 'the place is as before').toBe(middle.cells[1]);
    await expect(saved).not.toHaveBeenCalled();
  },
};

const columnCount = (element: Element) =>
  getComputedStyle(element)
    .gridTemplateColumns.split(' ')
    .filter((track) => track !== '').length;

/**
 * EF1, crop b, the desktop (spec phase 6 §4.3 EF1 "Popup"): the grid behind the scrim and the Dialog `lg` over it: the
 * title, the hint, two columns of Fields (Order and Total as text, Customer focused, Assignee a Select of Avatars, Note a
 * Textarea across both), Cancel and Save at the end, and no grip. Not as in the mockup: the words are English, the caret is
 * not drawn, the grid behind is the whole stage and not a card of 640px, and the Dialog is the library's own.
 */
export const EditPopup: Story = {
  parameters: { stage: 'viewport' },
  render: () => <PopupGrid />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const real = await realUserEvent();
    if (real) await real.unhover(root);
    editButton(root, 'DH-1028').click();
    const panel = await popupIsDrawn(root, canvasElement);
    await expect(panel).toHaveAttribute('data-size', 'lg');
    await expect(panel, 'no grip: not movable by default').not.toHaveAttribute('data-movable');
    await waitFor(
      () => expect(panel.getBoundingClientRect().width, 'the lg panel is 640px').toBe(640),
      DIALOG_SHOWN,
    );
    await expect(
      columnCount(popupOf(root).querySelector('.flg-data-grid-form-fields')!),
      'two columns of fields',
    ).toBe(2);
  },
};

/**
 * EF1, crop b, the phone (spec phase 6 §4.3 EF1 "Dialog toàn màn hình"): the same Dialog full screen at 390x844, one
 * column, Cancel and Save sharing the bottom row. The mockup draws the phone at zoom 0.55 inside a bezel; the story has
 * neither the bezel nor the zoom, and its measures are the window's.
 */
export const EditPopupPhone: Story = {
  tags: ['viewport-390x844'],
  parameters: { stage: 'viewport' },
  render: () => <PopupGrid width="100%" />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    // The window is a phone before the Dialog opens: it is there that the first focus is the title, not a field.
    const open = async () => {
      editButton(root, 'DH-1028').click();
      return popupIsDrawn(root, canvasElement, 'title');
    };
    const ran = await withViewport(async (viewport) => {
      await viewport.set(390, 844);
      const panel = await open();
      // The panel scales in: once it has settled it is the window.
      await waitFor(() => {
        const box = panel.getBoundingClientRect();
        expect(box.width, 'the panel is the window wide').toBe(390);
        expect(box.height, 'and high').toBe(844);
      }, DIALOG_SHOWN);
      await expect(getComputedStyle(panel).borderTopLeftRadius).toBe('0px');
      await expect(
        columnCount(popupOf(root).querySelector('.flg-data-grid-form-fields')!),
        'one column of fields',
      ).toBe(1);
      const [cancel, save] = Array.from(
        popupOf(root).querySelectorAll<HTMLElement>('.flg-card-footer button'),
      ) as [HTMLElement, HTMLElement];
      await expect(cancel.getBoundingClientRect().top).toBe(save.getBoundingClientRect().top);
      await expect(cancel.getBoundingClientRect().width).toBe(save.getBoundingClientRect().width);
      return true;
    });
    // Outside the story tests the window is already the phone the harness shoots.
    if (ran !== true) await open();
  },
};

/**
 * A row edited stays edited while it is out of view (fix wave of Plan F, B1): its editors go with the page and come
 * back with what was typed, and the focus stays on the button the user pressed, never taken back by the editor. One
 * page of two rows, the edited row on page 2, the pager's Next and Previous with real presses.
 */
export const EditedRowComesBack: Story = {
  tags: ['no-visual'],
  args: { paging: { pageSize: 2 }, onSaving: fn() },
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const button = (name: string) =>
      root.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
    // The pager's button is focused and pressed by its key: WebKit gives no focus to a button that is clicked.
    const press = async (name: string) => {
      button(name).focus();
      await real.keyboard('{Enter}');
    };
    await real.unhover(root);
    await press('Next page');
    await waitFor(
      () =>
        expect(root.querySelector('button[aria-label="Edit DH-1028"]'), 'page 2').not.toBeNull(),
      RENDER_UPDATE,
    );
    await real.click(editButton(root, 'DH-1028'));
    await waitFor(
      () => expect(editorOf(root, 'Customer'), 'the editor has the focus').toHaveFocus(),
      RENDER_UPDATE,
    );
    await real.keyboard('{End}!');
    await waitFor(
      () =>
        expect((editorOf(root, 'Customer') as HTMLInputElement).value).toBe('Công ty Bình Minh!'),
      RENDER_UPDATE,
    );

    // Next page: the row and its editors go, and the focus is on the button.
    await press('Next page');
    await waitFor(
      () => expect(editedRow(root), 'the editors went with the page').toBeNull(),
      RENDER_UPDATE,
    );
    await expect(button('Next page')).toHaveFocus();

    // Previous page: the row is back as it was left, and the focus stays where the user put it.
    await press('Previous page');
    await waitFor(
      () => expect(editedRow(root), 'the editors came back').not.toBeNull(),
      RENDER_UPDATE,
    );
    await expect((editorOf(root, 'Customer') as HTMLInputElement).value).toBe('Công ty Bình Minh!');
    await expect(button('Previous page'), 'the editor did not take the focus').toHaveFocus();
  },
};

/**
 * The mode changed while the confirm of a delete has the focus (fix wave of Plan F, B3): the Dialog and the Delete
 * button that opened it go with the mode, and the focus goes to the cell of the grid's place, never to the page. The
 * story changes the mode from inside, so no press moves the focus first.
 */
const ChangesMode = (props: DataGridProps<EditOrder>) => {
  const [editing, setEditing] = useState<DataGridProps<EditOrder>['editing']>({
    mode: 'row',
    allowDeleting: true,
  });
  const change = useRef(() => setEditing({ mode: 'cell' }));
  change.current = () => setEditing({ mode: 'cell' });
  return (
    <div
      ref={(element) => {
        if (element)
          (element as HTMLElement & { change?: () => void }).change = () => change.current();
      }}
    >
      <DataGrid {...props} editing={editing} />
    </div>
  );
};
export const ModeChangeKeepsFocus: Story = {
  tags: ['no-visual'],
  args: { onSaving: fn() },
  parameters: { stage: 'viewport' },
  render: (args) => <ChangesMode {...args} />,
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-data-grid')!;
    const confirm = () => root.querySelector<HTMLDialogElement>('dialog[open]');
    await real.unhover(root);
    await real.click(root.querySelector<HTMLElement>('button[aria-label="Delete DH-1028"]')!);
    await waitFor(() => expect(confirm(), 'the confirm opened').not.toBeNull(), POPUP_SHOWN);
    await waitFor(
      () => expect(confirm()!.contains(document.activeElement), 'it has the focus').toBe(true),
      RENDER_UPDATE,
    );
    (root.parentElement as HTMLElement & { change: () => void }).change();
    await waitFor(
      () => expect(confirm(), 'the confirm went with the mode').toBeNull(),
      RENDER_UPDATE,
    );
    await waitFor(
      () =>
        expect(tableOf(root).contains(document.activeElement), 'the focus is in the grid').toBe(
          true,
        ),
      RENDER_UPDATE,
    );
    await expect(document.activeElement).not.toBe(document.body);
  },
};
