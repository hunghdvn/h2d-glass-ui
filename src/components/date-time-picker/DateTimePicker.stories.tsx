import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { realUserEvent, settled } from '../../../.storybook/real-input';
import { withViewport } from '../../../.storybook/viewport';
import { hourCycleOf } from '../../internal/time';
import { machineTimeZone } from '../../internal/zone';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from '../dialog/Dialog';
import { Field } from '../field/Field';
import { Input } from '../input/Input';
import { DateTimePicker } from './DateTimePicker';
import type { DateTimePickerLabels } from './DateTimePicker';
import { instantText } from './date-time';

const meta = {
  title: 'Components/DateTimePicker',
  component: DateTimePicker,
  args: { onValueChange: fn(), onOpenChange: fn() },
  parameters: { stage: 'viewport' },
} satisfies Meta<typeof DateTimePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The words of the mockup (D1), which is in Vietnamese. */
const VI: DateTimePickerLabels = {
  openPicker: 'Chọn ngày giờ',
  dialog: 'Chọn ngày giờ',
  time: 'Giờ',
  invalidDate: 'Ngày không hợp lệ',
  unavailableDate: 'Ngày này không chọn được',
  previousMonth: 'Tháng trước',
  nextMonth: 'Tháng sau',
};

/**
 * What every DateTimePicker of the mockup has: Hanoi's language and zone, weeks from Monday as D1
 * draws them, and a fixed today, so that nothing changes with the day or the machine the stories run
 * on.
 */
const D1 = {
  locale: 'vi-VN',
  timeZone: 'Asia/Ho_Chi_Minh',
  weekStartsOn: 1,
  today: '2026-11-14',
  labels: VI,
} as const;

const column = { placeSelf: 'start', display: 'grid', gap: 12, width: 250 } as const;
/**
 * A look story that opens the popup reserves room under the field: the popup is in the top layer
 * and adds nothing to the height of the stage, which is all the visual harness shoots.
 */
const room = { ...column, minHeight: 420, alignContent: 'start' } as const;
/** On a phone the time column goes under the calendar, and the popup is twice as tall. */
const phoneRoom = { ...room, minHeight: 640 } as const;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** What Intl puts between the time and the day period (U+202F in current ICU) as a plain space. */
const n = (text: string) => text.replace(/\s/g, ' ');

/** The popup of the DateTimePicker in `root`, and whether the browser shows it. */
const popupIn = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('.flg-date-time-picker-popup')!;
const isShown = (root: HTMLElement) => popupIn(root).matches(':popover-open');
/** The column of times; it is drawn only while the popup is open. */
const listIn = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('.flg-time-column > .flg-time-list')!;
const rowIn = (root: HTMLElement, slot: string) =>
  root.querySelector<HTMLElement>(`[data-time="${slot}"]`)!;
const dayIn = (root: HTMLElement, iso: string) =>
  root.querySelector<HTMLElement>(`button[data-date="${iso}"]`)!;
const hiddenIn = (root: HTMLElement) =>
  root.querySelector<HTMLInputElement>('input[type="hidden"]')!;

const rounded = (box: DOMRect) => ({ w: Math.round(box.width), h: Math.round(box.height) });

const near = (actual: number, expected: number, tolerance = 0.5, what = 'distance') =>
  expect(Math.abs(actual - expected), `${what}: ${actual} against ${expected}`).toBeLessThanOrEqual(
    tolerance,
  );

/** A background that shows: neither transparent nor none. */
const TRANSPARENT = /^(rgba\(0, 0, 0, 0\)|transparent)$/;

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

/**
 * Runs the play of a look story at the size the harness shoots it at. Under `pnpm test:stories` the
 * frame Vitest runs a story in has a size of its own, 414px wide, under the 640px where the time
 * column goes under the calendar, so the window is set first and put back after (viewport.ts).
 * Elsewhere the window already has its size, and the play runs as it is.
 */
async function atSize(width: number, height: number, play: () => Promise<void>) {
  const ran = await withViewport(async (viewport) => {
    await viewport.set(width, height);
    await play();
    return true;
  });
  if (ran !== true) await play();
}

/** Opens the popup with a press on the button: the focus goes to the chosen day, 17 November. */
async function openWithTheButton(
  user: NonNullable<Awaited<ReturnType<typeof realUserEvent>>> | typeof userEvent,
  root: HTMLElement,
) {
  await user.click(within(root).getByRole('button', { name: 'Chọn ngày giờ' }));
  const popup = popupIn(root);
  await waitFor(() => expect(popup.matches(':popover-open')).toBe(true));
  await waitFor(() => expect(dayIn(popup, '2026-11-17')).toHaveFocus());
  return popup;
}

/** D1 (a) and (c): filled, and a day that does not exist, said in the Field. */
export const DateTimeFields: Story = {
  // The error of (c) exists only once the play has typed it and left.
  tags: ['visual-after-play'],
  render: () => (
    <div
      style={{
        placeSelf: 'start',
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 250px)',
        gap: 20,
        alignItems: 'start',
      }}
    >
      <Field label="Thời gian hẹn" style={{ width: 250 }}>
        <DateTimePicker {...D1} defaultValue="2026-11-14T07:30:00.000Z" />
      </Field>
      <Field label="Thời gian hẹn" style={{ width: 250 }}>
        <DateTimePicker {...D1} />
      </Field>
    </div>
  ),
  play: ({ canvas, canvasElement }) =>
    atSize(1280, 720, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const inputs = canvas.getAllByRole<HTMLInputElement>('textbox', { name: 'Thời gian hẹn' });
      await expect(inputs).toHaveLength(2);
      await user.click(inputs[1]!);
      await user.keyboard('31/11/2026 14:30');
      // Tab goes to the calendar button, which is the DateTimePicker's own: the text waits.
      await user.tab();
      await expect(within(inputs[1]!.parentElement!).getByRole('button')).toHaveFocus();
      // The picture is of the fields, not of a focus ring. Leaving the button is leaving the
      // DateTimePicker, and the text is read.
      (document.activeElement as HTMLElement | null)?.blur();
      for (const input of inputs) {
        const frame = input.parentElement!;
        await expect(Math.round(frame.getBoundingClientRect().width)).toBe(250);
        await expect(input).toHaveAttribute('placeholder', 'dd/mm/yyyy hh:mm');
        await expect(getComputedStyle(input).fontVariantNumeric).toBe('tabular-nums');
        const button = frame.querySelector('button')!;
        await expect(rounded(button.getBoundingClientRect())).toEqual({ w: 24, h: 24 });
        const icon = frame.querySelector('svg')!;
        await expect(rounded(icon.getBoundingClientRect())).toEqual({ w: 16, h: 16 });
        // The calendar icon, as D1 draws it, not the clock of a TimePicker.
        await expect(icon.querySelector('rect')).not.toBeNull();
      }
      // A closed popup is not drawn: the browser hides a closed popover, and no rule may undo it
      // (it would sit under the field, over the error of (c)).
      const popups = canvasElement.querySelectorAll<HTMLElement>('.flg-date-time-picker-popup');
      await expect(popups).toHaveLength(2);
      for (const popup of popups) await expect(getComputedStyle(popup).display).toBe('none');
      await expect(inputs[0]).toHaveValue('14/11/2026 14:30');
      await expect(inputs[1]).toHaveValue('31/11/2026 14:30');
      await expect(inputs[0]).not.toHaveAttribute('aria-invalid');
      await waitFor(() => expect(inputs[1]).toHaveAttribute('aria-invalid', 'true'));
      // A Field shows the message a render after the DateTimePicker has it.
      await waitFor(() =>
        expect(
          Array.from(canvasElement.querySelectorAll('.flg-field-error'), (one) => one.textContent),
        ).toEqual(['Ngày không hợp lệ']),
      );
      await expect(document.activeElement).toBe(document.body);
    }),
};

/**
 * D1 (b): 17 November chosen, today the 14th, ✓ at 14:30, and the keyboard on 15:00 in the column,
 * whose ring is part of the mockup: the focus stays there.
 */
export const DateTimeOpen: Story = {
  // The popup, and the keyboard row, exist only once the play has opened it.
  tags: ['visual-after-play'],
  render: (args) => (
    <div style={room}>
      <Field label="Thời gian hẹn" style={{ width: 250 }}>
        <DateTimePicker {...args} {...D1} defaultValue="2026-11-17T07:30:00.000Z" />
      </Field>
    </div>
  ),
  play: ({ canvas, canvasElement }) =>
    atSize(1280, 720, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const input = canvas.getByRole<HTMLInputElement>('textbox', { name: 'Thời gian hẹn' });
      const popup = await openWithTheButton(user, canvasElement);
      // Tab goes from the grid to the column, on the row of the value; ↓ moves to the next one.
      await user.tab();
      await user.keyboard('{ArrowDown}');
      await settled(popup);
      const list = listIn(popup);

      // Under the frame, 6px away, lined up with its start; the calendar, the line and the column
      // side by side, 12px apart.
      const frame = input.parentElement!.getBoundingClientRect();
      const box = popup.getBoundingClientRect();
      await expect(Math.round(box.top - frame.bottom)).toBe(6);
      await expect(Math.round(box.left)).toBe(Math.round(frame.left));
      await expect(getComputedStyle(popup).display).toBe('flex');
      await expect(getComputedStyle(popup).gap).toBe('12px');
      const calendar = popup.querySelector('.flg-calendar')!.getBoundingClientRect();
      await expect(Math.round(calendar.width)).toBe(252);
      const line = popup.querySelector('.flg-divider')!.getBoundingClientRect();
      await expect(Math.round(line.width)).toBe(1);
      near(line.height, calendar.height, 0.5, 'the line is as tall as the calendar');
      // The column is as wide as "00:00" in the font in use, and at least 84px; the popup is the sum
      // of its parts: padding, calendar, gap, line, gap, column, padding and the two borders.
      const timeColumn = popup.querySelector('.flg-time-column')!.getBoundingClientRect();
      await expect(timeColumn.width).toBeGreaterThanOrEqual(84);
      near(
        box.width,
        12 + 252 + 12 + 1 + 12 + timeColumn.width + 12 + 2,
        0.5,
        'the popup is as wide as its parts',
      );

      // The title lines up with the header of the calendar; the list with its grid.
      const title = popup.querySelector<HTMLElement>('.flg-time-column-title')!;
      await expect(Math.round(title.getBoundingClientRect().height)).toBe(34);
      await expect(title.textContent).toBe('Giờ');
      await expect(getComputedStyle(title).marginBottom).toBe('4px');
      const listBox = list.getBoundingClientRect();
      await expect(Math.round(listBox.height)).toBe(242);
      await expect(getComputedStyle(list).paddingTop).toBe('4px');
      await expect(Math.round(rowIn(list, '13:00').getBoundingClientRect().height)).toBe(30);
      // It opened with 14:30 in its middle, moved to a whole row: the first row in view is 13:00,
      // 4px under the top of the list, as D1 (b) draws it.
      const first = Array.from(list.querySelectorAll<HTMLElement>('[role="option"]')).find(
        (row) => row.getBoundingClientRect().top >= listBox.top - 0.5,
      )!;
      await expect(first.dataset.time).toBe('13:00');
      near(first.getBoundingClientRect().top - listBox.top, 4, 0.5, '13:00 under the list top');

      // The check mark is on 14:30 only; the keyboard is on 15:00, and the list points at it.
      const checked = list.querySelectorAll('[aria-selected="true"]');
      await expect(checked).toHaveLength(1);
      await expect(checked[0]).toBe(rowIn(list, '14:30'));
      await expect(list.querySelectorAll('.flg-menu-item-icon svg')).toHaveLength(1);
      await expect(rowIn(list, '14:30').querySelector('.flg-menu-item-icon svg')).not.toBeNull();
      await expect(list.querySelectorAll('[data-highlighted]')).toHaveLength(1);
      await expect(rowIn(list, '15:00')).toHaveAttribute('data-highlighted');
      await expect(list).toHaveAttribute('aria-activedescendant', rowIn(list, '15:00').id);
      // The list has the focus, from the keyboard; the ring is on the keyboard row, not the list.
      await expect(document.activeElement).toBe(list);
      await expect(list.matches(':focus-visible')).toBe(true);
      await expect(getComputedStyle(rowIn(list, '15:00')).outlineStyle).toBe('solid');
      await expect(getComputedStyle(list).outlineStyle).toBe('none');

      // The calendar: the 17th chosen, the 14th today.
      await expect(dayIn(popup, '2026-11-17').closest('td')).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(dayIn(popup, '2026-11-14')).toHaveAttribute('data-today');
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/** Not in the mockup: the same in en-US, with its weeks from Sunday, where the column grows for "12:30 PM". */
export const DateTimeOpenEnUS: Story = {
  tags: ['visual-after-play'],
  render: (args) => (
    <div style={room}>
      <Field label="Thời gian hẹn" style={{ width: 250 }}>
        <DateTimePicker
          {...args}
          {...D1}
          locale="en-US"
          weekStartsOn={0}
          defaultValue="2026-11-17T07:30:00.000Z"
        />
      </Field>
    </div>
  ),
  play: ({ canvas, canvasElement }) =>
    atSize(1280, 720, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const input = canvas.getByRole<HTMLInputElement>('textbox', { name: 'Thời gian hẹn' });
      const popup = await openWithTheButton(user, canvasElement);
      // The picture is of the popup, not of a focus ring.
      (document.activeElement as HTMLElement | null)?.blur();
      await settled(popup);
      const list = listIn(popup);
      await expect(n(input.value)).toBe('11/17/2026 2:30 PM');
      // The column never had the focus, so no row is the keyboard's.
      await expect(list.querySelectorAll('[data-highlighted]')).toHaveLength(0);
      // The column grows for the day period, and the rows fit in it.
      await expect(
        popup.querySelector('.flg-time-column')!.getBoundingClientRect().width,
      ).toBeGreaterThan(84);
      await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
      // The hour and minutes end at the same place in every row, and the period is 13px after them:
      // the 5px of its margin and the 8px gap of the row.
      const part = (slot: string, name: string) =>
        rowIn(list, slot)
          .querySelector<HTMLElement>(`.flg-time-option-${name}`)!
          .getBoundingClientRect();
      near(part('14:30', 'clock').right, part('10:00', 'clock').right, 0.5, 'the clocks line up');
      near(
        part('14:30', 'period').left - part('14:30', 'clock').right,
        13,
        0.5,
        'the period is 13px after the clock',
      );
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/** Not in the mockup: on a phone the time column goes under the calendar, the popup as wide as a DatePicker's. */
export const DateTimeOpenPhone: Story = {
  tags: ['visual-after-play', 'viewport-390x844'],
  render: (args) => (
    <div style={phoneRoom}>
      <Field label="Thời gian hẹn" style={{ width: 250 }}>
        <DateTimePicker {...args} {...D1} defaultValue="2026-11-17T07:30:00.000Z" />
      </Field>
    </div>
  ),
  play: ({ canvasElement }) =>
    atSize(390, 844, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const popup = await openWithTheButton(user, canvasElement);
      (document.activeElement as HTMLElement | null)?.blur();
      await settled(popup);
      await expect(Math.round(popup.getBoundingClientRect().width)).toBe(278);
      await expect(getComputedStyle(popup).flexDirection).toBe('column');
      await expect(rounded(popup.querySelector('.flg-divider')!.getBoundingClientRect())).toEqual({
        w: 252,
        h: 1,
      });
      await expect(
        Math.round(popup.querySelector('.flg-time-column')!.getBoundingClientRect().width),
      ).toBe(252);
      await expect(Math.round(listIn(popup).getBoundingClientRect().height)).toBe(158);
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/**
 * Daylight saving time in New York: a time that the clocks skip moves on by the hour skipped, and a
 * time that they show twice is the first of the two. The day that skips has no rows for the hour.
 */
export const DaylightSaving: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <DateTimePicker
        {...args}
        aria-label="Meeting"
        locale="vi-VN"
        timeZone="America/New_York"
        today="2026-03-08"
      />
      <button type="button">Next</button>
    </div>
  ),
  play: async ({ canvas, canvasElement, args }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const input = canvas.getByRole<HTMLInputElement>('textbox', { name: 'Meeting' });
    const hidden = hiddenIn(canvasElement);
    // The first Tab goes to the calendar button, which is the DateTimePicker's own; the second
    // leaves it, and the text is read.
    const typeAndLeave = async (text: string) => {
      await user.click(input);
      await user.clear(input);
      await user.keyboard(text);
      await user.tab();
      await user.tab();
      await expect(canvas.getByRole('button', { name: 'Next' })).toHaveFocus();
    };
    // 02:30 on 8 March does not exist in New York: the clocks go from 02:00 to 03:00.
    await typeAndLeave('08/03/2026 02:30');
    await waitFor(() => expect(input).toHaveValue('08/03/2026 03:30'));
    await expect(hidden).toHaveValue('2026-03-08T07:30:00.000Z');
    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-03-08T07:30:00.000Z');
    await expect(input).not.toHaveAttribute('aria-invalid');

    // 01:30 on 1 November comes twice: first in daylight time (UTC−4), then in standard time.
    await typeAndLeave('01/11/2026 01:30');
    await waitFor(() => expect(hidden).toHaveValue('2026-11-01T05:30:00.000Z'));
    await expect(input).toHaveValue('01/11/2026 01:30');
    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-11-01T05:30:00.000Z');

    // Opened on 8 March (the text that waits is read first), the column has no rows from 02:00 to
    // 02:59. It is left open: Esc would need the trusted input of the story tests.
    await user.click(input);
    await user.clear(input);
    await user.keyboard('08/03/2026 01:00');
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    await expect(hidden).toHaveValue('2026-03-08T06:00:00.000Z');
    const list = listIn(canvasElement);
    await expect(list.querySelector('[data-time="01:30"]')).not.toBeNull();
    await expect(list.querySelector('[data-time="02:00"]')).toBeNull();
    await expect(list.querySelector('[data-time="02:30"]')).toBeNull();
    await expect(list.querySelector('[data-time="03:00"]')).not.toBeNull();
    await expect(list.querySelectorAll('[role="option"]')).toHaveLength(46);
  },
};

/**
 * Without `timeZone` the text is in the zone of the browser, read once the page is in it: the zone
 * the story runs in is the machine's, so the text is compared with what the browser writes there.
 * The fixtures of Plan D run with a fixed `timezoneId`.
 */
export const NoTimeZone: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={column}>
      <DateTimePicker
        {...args}
        aria-label="Meeting"
        locale="vi-VN"
        today="2026-11-14"
        defaultValue="2026-11-14T07:30:00.000Z"
      />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const input = canvas.getByRole<HTMLInputElement>('textbox', { name: 'Meeting' });
    const text = instantText(Date.parse('2026-11-14T07:30:00.000Z'), machineTimeZone(), 'vi-VN', {
      hourCycle: hourCycleOf('vi-VN'),
      precision: 'minute',
    });
    await expect(text).toMatch(/^\d\d\/11\/2026 \d\d:30$/);
    await waitFor(() => expect(input).toHaveValue(text));
    await expect(hiddenIn(canvasElement)).toHaveValue('2026-11-14T07:30:00.000Z');
  },
};

/** Tab inside the popup: the grid, then the column, and on out of the DateTimePicker. */
export const TabInPopup: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <Field label="Thời gian hẹn">
        <DateTimePicker {...args} {...D1} defaultValue="2026-11-17T07:30:00.000Z" />
      </Field>
      <Field label="Ghi chú">
        <Input />
      </Field>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const popup = await openWithTheButton(real, canvasElement);
    const list = listIn(popup);
    // The grid has one Tab stop, the chosen day; the column is the next, on the row of the value.
    await real.keyboard('{Tab}');
    await waitFor(() => expect(list).toHaveFocus());
    await expect(rowIn(list, '14:30')).toHaveAttribute('data-highlighted');
    await expect(list).toHaveAttribute('aria-activedescendant', rowIn(list, '14:30').id);
    // The ring is on the keyboard row, not on the list as well.
    await expect(getComputedStyle(list).outlineStyle).toBe('none');
    await real.keyboard('{Shift>}{Tab}{/Shift}');
    await waitFor(() => expect(dayIn(popup, '2026-11-17')).toHaveFocus());
    // Leaving the column leaves the DateTimePicker: the popup closes behind the focus.
    await real.keyboard('{Tab}{Tab}');
    await waitFor(() => expect(canvas.getByRole('textbox', { name: 'Ghi chú' })).toHaveFocus());
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
  },
};

/** A day with no time left: the column is still a Tab stop, so the ring is drawn on the list itself. */
export const EmptyColumn: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <DateTimePicker
        {...args}
        aria-label="Meeting"
        locale="vi-VN"
        timeZone="Asia/Ho_Chi_Minh"
        today="2026-11-14"
        // 09:00 on the 15th in Hanoi: today, where the popup opens, has no time left.
        min="2026-11-15T02:00:00Z"
      />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await real.click(canvas.getByRole('textbox', { name: 'Meeting' }));
    await real.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    const popup = popupIn(canvasElement);
    await waitFor(() =>
      expect(popup.querySelector('[role="grid"]')).toContainElement(
        document.activeElement as HTMLElement,
      ),
    );
    const list = listIn(canvasElement);
    await expect(list.querySelectorAll('[data-time]')).toHaveLength(0);
    await real.keyboard('{Tab}');
    await waitFor(() => expect(list).toHaveFocus());
    await expect(list).not.toHaveAttribute('aria-activedescendant');
    // The theme's outline is transparent (forced colours and `prefers-contrast: more` give it a
    // colour): the ring the theme shows is the inner shadow.
    const style = getComputedStyle(list);
    await expect(style.boxShadow, 'the list shows where the focus is').toMatch(/inset/);
    await expect(style.outlineStyle).toBe('solid');
    await expect(style.outlineWidth).toBe('2px');
  },
};

/** The keys of the column, with the real scroll code: ↓ ↑, Home, End, Enter, Space, Esc. */
export const Keys: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <DateTimePicker
        {...args}
        aria-label="Meeting"
        locale="vi-VN"
        timeZone="Asia/Ho_Chi_Minh"
        today="2026-11-14"
        defaultValue="2026-11-17T07:30:00.000Z"
      />
    </div>
  ),
  play: async ({ canvas, canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const input = canvas.getByRole<HTMLInputElement>('textbox', { name: 'Meeting' });
    const keyboardRow = () => listIn(canvasElement).querySelector('[data-highlighted]');
    const openToTheColumn = async () => {
      await real.keyboard('{Alt>}{ArrowDown}{/Alt}');
      await waitFor(() => expect(isShown(canvasElement)).toBe(true));
      await waitFor(() => expect(dayIn(canvasElement, '2026-11-17')).toHaveFocus());
      await real.keyboard('{Tab}');
      await waitFor(() => expect(listIn(canvasElement)).toHaveFocus());
      return listIn(canvasElement);
    };
    await real.click(input);
    const list = await openToTheColumn();
    await expect(keyboardRow()).toBe(rowIn(list, '14:30'));
    // ↓ and ↑ move one row; the list points at it.
    await real.keyboard('{ArrowDown}');
    await expect(list).toHaveAttribute('aria-activedescendant', rowIn(list, '15:00').id);
    await real.keyboard('{ArrowUp}');
    await expect(keyboardRow()).toBe(rowIn(list, '14:30'));
    // End shows the last row whole, inside the list; Home goes back to the very top.
    await real.keyboard('{End}');
    await expect(keyboardRow()).toBe(rowIn(list, '23:30'));
    await waitFor(() =>
      expect(rowIn(list, '23:30').getBoundingClientRect().bottom).toBeLessThanOrEqual(
        list.getBoundingClientRect().bottom,
      ),
    );
    await expect(list.scrollTop).toBeGreaterThan(0);
    await real.keyboard('{ArrowDown}');
    await expect(keyboardRow()).toBe(rowIn(list, '23:30'));
    await real.keyboard('{Home}');
    await expect(keyboardRow()).toBe(rowIn(list, '00:00'));
    await waitFor(() => expect(list.scrollTop).toBe(0));
    // Enter chooses the keyboard row on the chosen day, closes, and leaves the focus in the input.
    await real.keyboard('{Enter}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-11-16T17:00:00.000Z');
    await expect(input).toHaveValue('17/11/2026 00:00');
    await waitFor(() => expect(input).toHaveFocus());

    // Open again: the keyboard starts on the new time; Space chooses too.
    const again = await openToTheColumn();
    await expect(keyboardRow()).toBe(rowIn(again, '00:00'));
    await real.keyboard('{ArrowDown}');
    await real.keyboard(' ');
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-11-16T17:30:00.000Z');
    await expect(input).toHaveValue('17/11/2026 00:30');
    await waitFor(() => expect(input).toHaveFocus());

    // The real Esc closes the popup from the column, keeps the text and the value, and gives the
    // focus back to the input.
    await openToTheColumn();
    await real.keyboard('{Escape}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveValue('17/11/2026 00:30');
    await expect(args.onValueChange).toHaveBeenCalledTimes(2);
  },
};

/** The pointer: a day keeps the time and the popup open, a hover tints a row, a time chooses. */
export const Pointer: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <DateTimePicker
        {...args}
        {...D1}
        aria-label="Meeting"
        defaultValue="2026-11-17T07:30:00.000Z"
      />
    </div>
  ),
  play: async ({ canvas, canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const input = canvas.getByRole<HTMLInputElement>('textbox', { name: 'Meeting' });
    const popup = await openWithTheButton(real, canvasElement);
    const list = listIn(popup);
    // A day pressed takes the time of the value; the popup stays open for the time, which has the
    // focus now.
    await real.click(dayIn(popup, '2026-11-20'));
    await waitFor(() => expect(list).toHaveFocus());
    await expect(isShown(canvasElement)).toBe(true);
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-11-20T07:30:00.000Z');
    await expect(input).toHaveValue('20/11/2026 14:30');
    await expect(rowIn(list, '14:30')).toHaveAttribute('data-highlighted');
    // A hover keeps the keyboard row where it is and gives the hovered one a background.
    await real.hover(rowIn(list, '16:00'));
    await waitFor(() =>
      expect(getComputedStyle(rowIn(list, '16:00')).backgroundColor).not.toMatch(TRANSPARENT),
    );
    await expect(list.querySelectorAll('[data-highlighted]')).toHaveLength(1);
    await expect(rowIn(list, '14:30')).toHaveAttribute('data-highlighted');
    await expect(list).toHaveAttribute('aria-activedescendant', rowIn(list, '14:30').id);
    // A time pressed chooses it, closes the popup and leaves the focus in the input.
    await real.click(rowIn(list, '16:00'));
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(args.onValueChange).toHaveBeenCalledTimes(2);
    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-11-20T09:00:00.000Z');
    await expect(input).toHaveValue('20/11/2026 16:00');
    await waitFor(() => expect(input).toHaveFocus());
  },
};

/** FormData through the hidden input in UTC, Enter and Ctrl+Enter that submit, and reset. */
export const InAForm: Story = {
  tags: ['no-visual'],
  render: () => (
    <form
      aria-label="Meeting"
      style={column}
      onSubmit={(event) => {
        // The page of the story does not navigate; the data is read here.
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        event.currentTarget.dataset.sent = JSON.stringify([data.get('at'), data.get('until')]);
      }}
    >
      <DateTimePicker
        {...D1}
        aria-label="Start"
        name="at"
        defaultValue="2026-11-14T07:30:00.000Z"
      />
      <DateTimePicker
        {...D1}
        aria-label="End"
        name="until"
        defaultValue="2026-11-14T09:00:00.000Z"
      />
      <button type="submit">Save</button>
    </form>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const form = canvasElement.querySelector('form')!;
    const start = canvas.getByRole<HTMLInputElement>('textbox', { name: 'Start' });
    const end = canvas.getByRole<HTMLInputElement>('textbox', { name: 'End' });
    const data = () => {
      const all = new FormData(form);
      return [all.get('at'), all.get('until')];
    };
    await expect(data()).toEqual(['2026-11-14T07:30:00.000Z', '2026-11-14T09:00:00.000Z']);
    // Enter reads the text and the form submits that instant, in UTC; no minutes is :00.
    await user.click(start);
    await user.clear(start);
    await user.keyboard('14/11/2026 9{Enter}');
    await waitFor(() => expect(form.dataset.sent).toBeDefined());
    await expect(JSON.parse(form.dataset.sent!)).toEqual([
      '2026-11-14T02:00:00.000Z',
      '2026-11-14T09:00:00.000Z',
    ]);
    await expect(start).toHaveValue('14/11/2026 09:00');
    // Enter with Ctrl held is Enter too: Firefox submits a form on it, Chromium and WebKit do not.
    // A browser that submits sends the instant just read.
    delete form.dataset.sent;
    await user.click(end);
    await user.clear(end);
    await user.keyboard('15/11/2026 10:00{Control>}{Enter}{/Control}');
    await waitFor(() =>
      expect(data()).toEqual(['2026-11-14T02:00:00.000Z', '2026-11-15T03:00:00.000Z']),
    );
    await expect(end).toHaveValue('15/11/2026 10:00');
    if (form.dataset.sent !== undefined) {
      await expect(JSON.parse(form.dataset.sent)).toEqual([
        '2026-11-14T02:00:00.000Z',
        '2026-11-15T03:00:00.000Z',
      ]);
    }
    // Reset goes back to the defaults and says nothing.
    form.reset();
    await waitFor(() => expect(start).toHaveValue('14/11/2026 14:30'));
    await expect(end).toHaveValue('14/11/2026 16:00');
    await expect(data()).toEqual(['2026-11-14T07:30:00.000Z', '2026-11-14T09:00:00.000Z']);
    await expect(canvasElement.querySelector('.flg-field-error')).toBeNull();
    await expect(start).not.toHaveAttribute('aria-invalid');
    await expect(end).not.toHaveAttribute('aria-invalid');
  },
};

/** In a modal Dialog: the first Esc closes only the popup, the second closes the Dialog. */
export const InADialog: Story = {
  tags: ['no-visual'],
  render: () => (
    <Dialog>
      <DialogTrigger variant="secondary">Book a meeting</DialogTrigger>
      <DialogContent size="sm">
        <DialogTitle>Book a meeting</DialogTitle>
        <Field label="Start">
          <DateTimePicker {...D1} defaultValue="2026-11-17T07:30:00.000Z" />
        </Field>
        <DialogFooter>
          <DialogClose>Save</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async ({ canvas, canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await real.click(canvas.getByRole('button', { name: 'Book a meeting' }));
    const dialog = canvasElement.querySelector('dialog')!;
    await expect(dialog.open).toBe(true);
    const input = within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Start' });
    await real.click(input);
    await real.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() => expect(isShown(dialog)).toBe(true));
    await waitFor(() => expect(dayIn(dialog, '2026-11-17')).toHaveFocus());
    // The first Esc closes the topmost layer, the popup: the Dialog stays, the focus is the input's.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(isShown(dialog)).toBe(false));
    await delay(50);
    await expect(dialog.open).toBe(true);
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveValue('17/11/2026 14:30');
    // The second has no popup left to close, so it closes the Dialog.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(dialog.open).toBe(false));
  },
};
