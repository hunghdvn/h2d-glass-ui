import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FormEvent } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { realUserEvent, settled } from '../../../.storybook/real-input';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from '../dialog/Dialog';
import { Field } from '../field/Field';
import { MonthPicker } from './MonthPicker';
import type { MonthPickerLabels } from './MonthPicker';

const meta = {
  title: 'Components/MonthPicker',
  component: MonthPicker,
  args: { onValueChange: fn(), onOpenChange: fn() },
  parameters: { stage: 'viewport' },
} satisfies Meta<typeof MonthPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The words of the mockup (M1), which is in Vietnamese. */
const VI: MonthPickerLabels = {
  openPicker: 'Chọn tháng',
  dialog: 'Chọn tháng',
  previousYear: 'Năm trước',
  nextYear: 'Năm sau',
  invalidMonth: 'Tháng không hợp lệ',
  unavailableMonth: 'Tháng này không chọn được',
};

/**
 * What every MonthPicker of the mockup has: its language, a fixed today (a Saturday in November, so
 * that nothing changes with the day the stories run on) and the last month that can be chosen, the
 * month of today, so that December is locked.
 */
const M1 = { locale: 'vi-VN', today: '2026-11-14', max: '2026-11', labels: VI } as const;

/** The width of the field on the stage of the mockup (M1 `.mk-mf`). */
const field = { width: 196 } as const;
const column = { placeSelf: 'start', display: 'grid', gap: 20, width: 196 } as const;
/**
 * A look story that opens the popup reserves room under the field: the popup is in the top layer and
 * adds nothing to the height of the stage, which is all the visual harness shoots.
 */
const room = { ...column, alignContent: 'start', minHeight: 300 } as const;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const rootIn = (root: HTMLElement) => root.querySelector<HTMLElement>('.flg-month-picker') ?? root;
/** The popup of the MonthPicker in `root`, and whether the browser shows it. */
const popupIn = (root: HTMLElement) => root.querySelector<HTMLElement>('.flg-date-picker-popup')!;
const isShown = (root: HTMLElement) => popupIn(root).matches(':popover-open');
const frameIn = (root: HTMLElement) => root.querySelector<HTMLElement>('.flg-input')!;
const inputIn = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[type="text"]')!;
const hiddenIn = (root: HTMLElement) =>
  root.querySelector<HTMLInputElement>('input[type="hidden"]')!;
const monthIn = (root: HTMLElement, month: string) =>
  root.querySelector<HTMLElement>(`button[data-month="${month}"]`)!;
const titleIn = (root: HTMLElement) => root.querySelector('.flg-calendar-title')!.textContent;
const yearButton = (root: HTMLElement, name: string) => within(root).getByRole('button', { name });

const rounded = (box: DOMRect) => ({ w: Math.round(box.width), h: Math.round(box.height) });

/** Forced colours drop every shadow, and `prefers-contrast: more` makes the ring an outline. */
const ringIsAShadow = () =>
  !matchMedia('(forced-colors: active)').matches && !matchMedia('(prefers-contrast: more)').matches;

/**
 * The popup of a look story ends inside the stage, out of its padding: the harness shoots the stage
 * alone, a popup in the top layer adds nothing to the stage's height, and one that ran past it would
 * be cut in the baseline.
 */
async function endsInsideTheStage(canvasElement: HTMLElement, popup: HTMLElement) {
  const stage = canvasElement.querySelector<HTMLElement>('[data-testid="flg-stage"]')!;
  const space =
    stage.getBoundingClientRect().bottom - parseFloat(getComputedStyle(stage).paddingBottom);
  await expect(
    popup.getBoundingClientRect().bottom,
    'the popup ends inside the stage',
  ).toBeLessThanOrEqual(space);
}

type User = NonNullable<Awaited<ReturnType<typeof realUserEvent>>> | typeof userEvent;

/** Opens the popup with a press on the button; the focus goes to `focus` in the grid. */
async function openWithTheButton(user: User, root: HTMLElement, focus: string) {
  await user.click(within(root).getByRole('button', { name: 'Chọn tháng' }));
  const popup = popupIn(root);
  await waitFor(() => expect(popup.matches(':popover-open')).toBe(true));
  await waitFor(() => expect(monthIn(popup, focus)).toHaveFocus());
  return popup;
}

/** Opens the popup with Alt+ArrowDown in the input that has the focus; the focus goes to `focus`. */
async function openWithTheKeys(user: User, root: HTMLElement, focus: string) {
  await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
  const popup = popupIn(root);
  await waitFor(() => expect(popup.matches(':popover-open')).toBe(true));
  await waitFor(() => expect(monthIn(popup, focus)).toHaveFocus());
  return popup;
}

/**
 * Opens the popup of a look story that shows a keyboard ring. With the trusted input of a test run it
 * presses the button, as a person does. The visual harness has only synthetic input, and a focus that
 * a script moves after a press with the pointer is not a keyboard focus: so there the focus goes to the
 * input first (a text input always shows it) and Alt+ArrowDown opens, which keeps the ring on the months.
 */
async function openForALook(root: HTMLElement, focus: string) {
  const real = await realUserEvent();
  if (real) return openWithTheButton(real, root, focus);
  inputIn(root).focus();
  return openWithTheKeys(userEvent, root, focus);
}

/** Keeps what a form submits on the form, for the play to read: the page of a story does not navigate. */
function keepWhatIsSent(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const sent = JSON.parse(event.currentTarget.dataset.sent ?? '[]') as unknown[];
  sent.push(new FormData(event.currentTarget).get('period'));
  event.currentTarget.dataset.sent = JSON.stringify(sent);
}
const sentBy = (form: HTMLFormElement) => JSON.parse(form.dataset.sent ?? '[]') as unknown[];

/** M1 (a): the pay period, October 2026; and the same field empty, with its placeholder. */
export const MonthFields: Story = {
  render: (args) => (
    <div style={column}>
      <Field label="Kỳ lương" style={field}>
        <MonthPicker {...args} {...M1} defaultValue="2026-10" />
      </Field>
      <Field label="Kỳ lương" style={field}>
        <MonthPicker {...args} {...M1} />
      </Field>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const roots = Array.from(canvasElement.querySelectorAll<HTMLElement>('.flg-month-picker'));
    await expect(roots).toHaveLength(2);
    await expect(canvas.getAllByRole('textbox', { name: 'Kỳ lương' })).toHaveLength(2);
    for (const root of roots) {
      await expect(Math.round(frameIn(root).getBoundingClientRect().width)).toBe(196);
      // A closed popup is not drawn.
      await expect(getComputedStyle(popupIn(root)).display).toBe('none');
      await expect(root.querySelector('.flg-date-picker-button rect')).not.toBeNull();
    }
    await expect(inputIn(roots[0]!)).toHaveValue('10/2026');
    await expect(hiddenIn(roots[0]!)).toHaveValue('2026-10');
    await expect(inputIn(roots[1]!)).toHaveValue('');
    await expect(inputIn(roots[1]!)).toHaveAttribute('placeholder', 'mm/yyyy');
  },
};

/**
 * M1 (b): October 2026 open on its year, the keyboard on September. December is locked by `max`, so is
 * the button to the next year, November is today.
 */
export const MonthOpen: Story = {
  // The popup, and the keyboard ring, exist only once the play has opened it.
  tags: ['visual-after-play'],
  render: (args) => (
    <div style={room}>
      <Field label="Kỳ lương" style={field}>
        <MonthPicker {...args} {...M1} defaultValue="2026-10" />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const root = rootIn(canvasElement);
    const popup = await openForALook(root, '2026-10');
    const user = (await realUserEvent()) ?? userEvent;
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(monthIn(popup, '2026-09')).toHaveFocus());
    await settled(popup);

    // Under the frame, 6px away, as wide as a DatePicker's popup, holding a calendar of 252px.
    const frame = frameIn(root).getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    await expect(Math.round(box.width)).toBe(278);
    await expect(Math.round(box.top - frame.bottom)).toBe(6);
    await expect(Math.round(box.left)).toBe(Math.round(frame.left));
    const calendar = popup.querySelector<HTMLElement>('.flg-month-calendar')!;
    await expect(Math.round(calendar.getBoundingClientRect().width)).toBe(252);
    const grid = popup.querySelector<HTMLElement>('.flg-month-grid')!;
    await expect(Math.round(grid.getBoundingClientRect().width)).toBe(252);
    await expect(titleIn(popup)).toBe('2026');

    // Four rows of three: cells 42px high, a month 72 by 34px in each.
    await expect(grid.querySelectorAll('tr')).toHaveLength(4);
    await expect(grid.querySelectorAll('td')).toHaveLength(12);
    for (const cell of Array.from(grid.querySelectorAll('td'))) {
      await expect(Math.round(cell.getBoundingClientRect().height)).toBe(42);
    }
    for (const month of Array.from(grid.querySelectorAll('button'))) {
      await expect(rounded(month.getBoundingClientRect())).toEqual({ w: 72, h: 34 });
    }

    // September has the keyboard focus and shows the ring.
    const september = monthIn(popup, '2026-09');
    await expect(september.matches(':focus-visible')).toBe(true);
    if (ringIsAShadow()) await expect(getComputedStyle(september).boxShadow).not.toBe('none');
    // October is chosen, November is today, December is locked, and so is the next year.
    await expect(monthIn(popup, '2026-10').closest('td')).toHaveAttribute('data-chosen');
    await expect(monthIn(popup, '2026-11')).toHaveAttribute('data-today');
    const december = monthIn(popup, '2026-12');
    await expect(december).toHaveAttribute('aria-disabled', 'true');
    await expect(getComputedStyle(december).textDecorationLine).toBe('line-through');
    await expect(yearButton(popup, 'Năm sau')).toHaveAttribute('aria-disabled', 'true');
    await expect(yearButton(popup, 'Năm trước')).not.toHaveAttribute('aria-disabled');
    await endsInsideTheStage(canvasElement, popup);
  },
};

/** M1 (c): one year back, 2025, where nothing is chosen, current or locked. */
export const MonthPrevYear: Story = {
  tags: ['visual-after-play'],
  render: (args) => (
    <div style={room}>
      <Field label="Kỳ lương" style={field}>
        <MonthPicker {...args} {...M1} defaultValue="2026-10" />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const root = rootIn(canvasElement);
    const popup = await openWithTheButton(user, root, '2026-10');
    await user.click(yearButton(popup, 'Năm trước'));
    await waitFor(() => expect(titleIn(popup)).toBe('2025'));
    // The picture is of the year, not of the focus on the button that took it there.
    (document.activeElement as HTMLElement | null)?.blur();
    await settled(popup);
    await expect(popup.querySelectorAll('button[data-month]')).toHaveLength(12);
    await expect(popup.querySelectorAll('td[data-chosen]')).toHaveLength(0);
    await expect(popup.querySelectorAll('[data-today]')).toHaveLength(0);
    await expect(popup.querySelectorAll('button[data-month][aria-disabled]')).toHaveLength(0);
    // The year buttons are both live now.
    await expect(yearButton(popup, 'Năm trước')).not.toHaveAttribute('aria-disabled');
    await expect(yearButton(popup, 'Năm sau')).not.toHaveAttribute('aria-disabled');
    await endsInsideTheStage(canvasElement, popup);
  },
};

/**
 * Every key of the grid, with the real keyboard, stopped at `max`: the months of a row, the rows, the
 * year on Page Up and Page Down and across its ends. Esc closes and the focus goes to the input.
 */
export const Keys: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <MonthPicker {...args} {...M1} aria-label="Kỳ lương" defaultValue="2026-10" />
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = rootIn(canvasElement);
    await real.click(inputIn(root));
    const popup = await openWithTheKeys(real, root, '2026-10');
    const on = async (month: string, year: string) => {
      await waitFor(() => expect(monthIn(popup, month)).toHaveFocus());
      await expect(titleIn(popup)).toBe(year);
    };
    // Left, right, up, down and `max` (2026-11): a key past it stays on it.
    await real.keyboard('{ArrowRight}');
    await on('2026-11', '2026');
    await real.keyboard('{ArrowRight}');
    await on('2026-11', '2026');
    await real.keyboard('{ArrowDown}');
    await on('2026-11', '2026');
    await real.keyboard('{ArrowLeft}');
    await on('2026-10', '2026');
    await real.keyboard('{ArrowUp}');
    await on('2026-07', '2026');
    // Home and End: the first and the last month of the row of three.
    await real.keyboard('{Home}');
    await on('2026-07', '2026');
    await real.keyboard('{End}');
    await on('2026-09', '2026');
    await real.keyboard('{ArrowDown}');
    await on('2026-11', '2026');
    await expect(popup.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
    // Page Up and Page Down: a year, and the month stays; past `max` it stops.
    await real.keyboard('{PageUp}');
    await on('2025-11', '2025');
    await real.keyboard('{PageUp}');
    await on('2024-11', '2024');
    await real.keyboard('{PageDown}');
    await on('2025-11', '2025');
    await real.keyboard('{PageDown}');
    await on('2026-11', '2026');
    await real.keyboard('{PageDown}');
    await on('2026-11', '2026');
    // Across the ends of a year.
    await real.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    await on('2026-02', '2026');
    await real.keyboard('{ArrowLeft}');
    await on('2026-01', '2026');
    await real.keyboard('{ArrowLeft}');
    await on('2025-12', '2025');
    await real.keyboard('{ArrowRight}');
    await on('2026-01', '2026');
    // Enter chooses the month with the focus, closes, and gives the focus back to the input.
    await real.keyboard('{ArrowRight}{Enter}');
    await waitFor(() => expect(isShown(root)).toBe(false));
    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-02');
    await expect(inputIn(root)).toHaveValue('02/2026');
    await waitFor(() => expect(inputIn(root)).toHaveFocus());
    // Esc closes and chooses nothing.
    await openWithTheKeys(real, root, '2026-02');
    await real.keyboard('{ArrowRight}{Escape}');
    await waitFor(() => expect(isShown(root)).toBe(false));
    await waitFor(() => expect(inputIn(root)).toHaveFocus());
    await expect(inputIn(root)).toHaveValue('02/2026');
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
  },
};

/** The buttons to the next and previous year, with real presses, and where `min` and `max` stop them. */
export const YearButtons: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <MonthPicker {...args} {...M1} aria-label="Kỳ lương" defaultValue="2026-10" min="2025-03" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const root = rootIn(canvasElement);
    const popup = await openWithTheButton(user, root, '2026-10');
    // `max` is November 2026: there is no year after it.
    const next = yearButton(popup, 'Năm sau');
    const previous = yearButton(popup, 'Năm trước');
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    // The browser does not press a button that is `aria-disabled` as it does not a disabled one, so
    // a press on it here is a synthetic click, which the button must ignore.
    await userEvent.click(next);
    await expect(titleIn(popup)).toBe('2026');
    await expect(isShown(root)).toBe(true);

    await user.click(previous);
    await waitFor(() => expect(titleIn(popup)).toBe('2025'));
    // `min` is March 2025: January and February are locked, and no year is before it.
    await expect(monthIn(popup, '2025-01')).toHaveAttribute('aria-disabled', 'true');
    await expect(monthIn(popup, '2025-02')).toHaveAttribute('aria-disabled', 'true');
    await expect(monthIn(popup, '2025-03')).not.toHaveAttribute('aria-disabled');
    await expect(previous).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(previous);
    await expect(titleIn(popup)).toBe('2025');
    // Nothing is marked in 2025: the tab stop is on the first month that can be chosen.
    await expect(popup.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
    await expect(monthIn(popup, '2025-03')).toHaveAttribute('tabindex', '0');

    await user.click(next);
    await waitFor(() => expect(titleIn(popup)).toBe('2026'));
    await expect(monthIn(popup, '2026-10')).toHaveAttribute('tabindex', '0');
    // A press on a month of another year chooses it.
    await user.click(previous);
    await waitFor(() => expect(titleIn(popup)).toBe('2025'));
    await user.click(monthIn(popup, '2025-08'));
    await waitFor(() => expect(isShown(root)).toBe(false));
    await expect(inputIn(root)).toHaveValue('08/2025');
    await expect(hiddenIn(root)).toHaveValue('2025-08');
  },
};

/** In a form: Enter and Ctrl+Enter submit the month typed as `YYYY-MM`; a reset puts the default back. */
export const InAForm: Story = {
  tags: ['no-visual'],
  render: () => (
    <form onSubmit={keepWhatIsSent} style={column}>
      <Field label="Kỳ lương" style={field}>
        <MonthPicker {...M1} max={undefined} name="period" defaultValue="2026-10" />
      </Field>
      <button type="submit">Gửi</button>
    </form>
  ),
  play: async ({ canvas, canvasElement }) => {
    const form = canvasElement.querySelector('form')!;
    const input = canvas.getByRole<HTMLInputElement>('textbox', { name: 'Kỳ lương' });
    const user = (await realUserEvent()) ?? userEvent;
    const data = () => new FormData(form).get('period');
    await expect(data()).toBe('2026-10');

    // Enter reads the text and the form submits that month, not the one from before the key.
    await user.clear(input);
    await user.type(input, '11/2026{Enter}');
    await waitFor(() => expect(sentBy(form)).toEqual(['2026-11']));
    await expect(input).toHaveValue('11/2026');

    // Ctrl+Enter reads the text too, before any render: what the form holds is the month typed. Whether
    // the browser then submits (Firefox does, Chromium does not) is its own, so the entries sent so far
    // are only ever months that were typed.
    await user.clear(input);
    await user.type(input, '12/2026');
    await user.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() => expect(data()).toBe('2026-12'));
    await expect(['2026-11', '2026-12']).toEqual(expect.arrayContaining(sentBy(form)));
    await expect(input).toHaveValue('12/2026');
    form.requestSubmit();
    await waitFor(() => expect(sentBy(form).at(-1)).toBe('2026-12'));

    // Text that is no month is not sent.
    const sentBefore = sentBy(form).length;
    await user.clear(input);
    await user.type(input, 'abc{Enter}');
    await delay(50);
    await expect(sentBy(form)).toHaveLength(sentBefore);
    await expect(input).toHaveValue('abc');

    // Reset: the default comes back.
    form.reset();
    await waitFor(() => expect(input).toHaveValue('10/2026'));
    await expect(data()).toBe('2026-10');
  },
};

/** The order of month and year of each locale: the same month typed three ways, written back in its own. */
export const Locales: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={column}>
      <MonthPicker aria-label="Swedish" locale="sv-SE" today="2026-11-14" />
      <MonthPicker aria-label="German" locale="de-DE" today="2026-11-14" />
      <MonthPicker aria-label="English" locale="en-US" today="2026-11-14" />
      <button type="button">Next</button>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const cases: Array<[string, string, string]> = [
      ['Swedish', '2026/11', '2026-11'],
      ['German', '11-2026', '11.2026'],
      ['English', '11.2026', '11/2026'],
    ];
    for (const [name, typed, shown] of cases) {
      const input = canvas.getByRole<HTMLInputElement>('textbox', { name });
      await user.click(input);
      await user.keyboard(typed);
      await user.click(canvas.getByRole('button', { name: 'Next' }));
      await waitFor(() => expect(input).toHaveValue(shown));
      await expect(input).not.toHaveAttribute('aria-invalid', 'true');
    }
    const hiddens = Array.from(
      canvasElement.querySelectorAll<HTMLInputElement>('input[type="hidden"]'),
    );
    await expect(hiddens).toHaveLength(3);
    for (const hidden of hiddens) await expect(hidden).toHaveValue('2026-11');
  },
};

/** The ring on the input's frame and on a month shows in the theme, and a closed popup is not drawn. */
export const FocusRings: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <button type="button">Trước</button>
      <MonthPicker {...args} {...M1} aria-label="Kỳ lương" defaultValue="2026-10" />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = rootIn(canvasElement);
    const frame = frameIn(root);
    const popup = popupIn(root);
    await real.click(canvas.getByRole('button', { name: 'Trước' }));
    await real.tab();
    await expect(inputIn(root)).toHaveFocus();
    await expect(inputIn(root).matches(':focus-visible')).toBe(true);
    await settled(frame);
    await expect(getComputedStyle(frame).boxShadow, 'the frame around the text').not.toBe('none');

    await openWithTheKeys(real, root, '2026-10');
    const month = monthIn(popup, '2026-10');
    await expect(month.matches(':focus-visible'), 'the month has the keyboard focus').toBe(true);
    await settled(month);
    await expect(getComputedStyle(month).boxShadow, 'the month shows the ring').not.toBe('none');

    await real.keyboard('{Escape}');
    await waitFor(() => expect(isShown(root)).toBe(false));
    await expect(getComputedStyle(popup).display).toBe('none');
    await waitFor(() => expect(inputIn(root)).toHaveFocus());
  },
};

/** In a modal Dialog: the first Esc closes only the popup, the second closes the Dialog. */
export const InADialog: Story = {
  tags: ['no-visual'],
  render: () => (
    <Dialog>
      <DialogTrigger variant="secondary">Chốt lương</DialogTrigger>
      <DialogContent size="sm">
        <DialogTitle>Chốt lương</DialogTitle>
        <Field label="Kỳ lương">
          <MonthPicker {...M1} defaultValue="2026-10" />
        </Field>
        <DialogFooter>
          <DialogClose>Gửi</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async ({ canvas, canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await real.click(canvas.getByRole('button', { name: 'Chốt lương' }));
    const dialog = canvasElement.querySelector('dialog')!;
    await waitFor(() => expect(dialog.open).toBe(true));
    const input = within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Kỳ lương' });
    await real.click(input);
    await openWithTheKeys(real, dialog, '2026-10');
    // The first Esc closes the topmost layer, the popup: the Dialog stays, the focus is the input's.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(isShown(dialog)).toBe(false));
    await delay(50);
    await expect(dialog.open).toBe(true);
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveValue('10/2026');
    // The second has no popup left to close, so it closes the Dialog.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(dialog.open).toBe(false));
  },
};
