import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FormEvent } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { realUserEvent, settled } from '../../../.storybook/real-input';
import { withViewport } from '../../../.storybook/viewport';
import type { CalendarRange } from '../calendar/Calendar';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from '../dialog/Dialog';
import { Field } from '../field/Field';
import { DateRangePicker } from './DateRangePicker';
import type { DateRangePickerLabels } from './DateRangePicker';
import { dateRangePresets } from './presets';

const meta = {
  title: 'Components/DateRangePicker',
  component: DateRangePicker,
  args: { onValueChange: fn(), onOpenChange: fn() },
  parameters: { stage: 'viewport' },
} satisfies Meta<typeof DateRangePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The words of the mockup (R1), which is in Vietnamese. */
const VI: DateRangePickerLabels = {
  openCalendar: 'Chọn khoảng ngày',
  dialog: 'Chọn khoảng ngày',
  start: 'Ngày bắt đầu',
  end: 'Ngày kết thúc',
  presets: 'Khoảng có sẵn',
  invalidDate: 'Ngày không hợp lệ',
  unavailableDate: 'Ngày này không chọn được',
  incompleteRange: 'Nhập đủ hai ngày',
  previousMonth: 'Tháng trước',
  nextMonth: 'Tháng sau',
};

/**
 * What every DateRangePicker of the mockup has: its language, weeks from Monday as R1 draws them, and
 * a fixed today, a Saturday, so that nothing changes with the day the stories run on.
 */
const R1 = { locale: 'vi-VN', today: '2026-11-14', weekStartsOn: 1, labels: VI } as const;

/** The nine presets of the mockup, in its words. */
const PRESETS = dateRangePresets({
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  last7Days: '7 ngày qua',
  last30Days: '30 ngày qua',
  thisWeek: 'Tuần này',
  thisMonth: 'Tháng này',
  lastMonth: 'Tháng trước',
  thisQuarter: 'Quý này',
  thisYear: 'Năm nay',
});

/** The width of the field on the stage of the mockup (R1 `.mk-r1f`). */
const field = { width: 264 } as const;
const column = {
  placeSelf: 'start',
  display: 'grid',
  gap: 12,
  width: 264,
  alignContent: 'start',
} as const;
/**
 * A look story that opens the popup reserves room under the field: the popup is in the top layer
 * and adds nothing to the height of the stage, which is all the visual harness shoots.
 */
const wideRoom = { ...column, minHeight: 420 } as const;
const mediumRoom = { ...column, minHeight: 460 } as const;
/** On a phone the field is as wide as the stage. */
const phoneRoom = {
  placeSelf: 'stretch',
  display: 'grid',
  alignContent: 'start',
  minHeight: 560,
} as const;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const rootIn = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('.flg-date-range-picker') ?? root;
/** The popup of the DateRangePicker in `root`, and whether the browser shows it. */
const popupIn = (root: HTMLElement) => root.querySelector<HTMLElement>('.flg-date-range-popup')!;
const isShown = (root: HTMLElement) => popupIn(root).matches(':popover-open');
const frameIn = (root: HTMLElement) => root.querySelector<HTMLElement>('.flg-input')!;
const startIn = (root: HTMLElement) =>
  root.querySelector<HTMLInputElement>('input[data-end="start"]')!;
const endIn = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[data-end="end"]')!;
const hiddenIn = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLInputElement>(`input[type="hidden"][name="${name}"]`)!;
const dayIn = (root: HTMLElement, iso: string) =>
  root.querySelector<HTMLElement>(`button[data-date="${iso}"]`)!;
const cellIn = (root: HTMLElement, iso: string) => dayIn(root, iso).closest('td')!;
const listIn = (root: HTMLElement) => root.querySelector<HTMLElement>('[role="listbox"]')!;
const optionsIn = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('[role="option"]'));
const optionIn = (root: HTMLElement, label: string) =>
  optionsIn(root).find((option) => option.textContent === label)!;
const rowOfChips = (root: HTMLElement) => root.querySelector<HTMLElement>('.flg-date-range-chips')!;
const chipIn = (root: HTMLElement, label: string) =>
  Array.from(root.querySelectorAll<HTMLElement>('.flg-date-range-chip')).find(
    (chip) => chip.textContent === label,
  )!;
const monthsIn = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('.flg-calendar-month'));
/** The dates of the days whose cell matches `selector`, such as `[data-preview]`. */
const datesWhere = (root: HTMLElement, selector: string) =>
  Array.from(
    root.querySelectorAll<HTMLElement>(`td${selector} > button`),
    (day) => day.dataset.date,
  );
const nov = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `2026-11-${String(from + i).padStart(2, '0')}`);

const rounded = (box: DOMRect) => ({ w: Math.round(box.width), h: Math.round(box.height) });

const near = (actual: number, expected: number, tolerance = 0.5, what = 'distance') =>
  expect(Math.abs(actual - expected), `${what}: ${actual} against ${expected}`).toBeLessThanOrEqual(
    tolerance,
  );

/** A background that shows: neither transparent nor none. */
const TRANSPARENT = /^(rgba\(0, 0, 0, 0\)|transparent)$/;

/** Forced colours drop every shadow: the bar under an input is a border there. */
const forcedColors = () => matchMedia('(forced-colors: active)').matches;
/**
 * The focus ring of the theme is a shadow; under `prefers-contrast: more` and in forced colours it
 * is the outline, so a look story run in those modes by the visual harness does not ask for one.
 */
const ringIsAShadow = () => !forcedColors() && !matchMedia('(prefers-contrast: more)').matches;

/** The computed `rgb(…)` value of a CSS colour, such as `var(--flg-accent-solid)`, in `host`'s theme. */
function resolveColor(host: HTMLElement, value: string): string {
  const probe = document.createElement('span');
  probe.style.color = value;
  host.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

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
 * frame Vitest runs a story in has a size of its own, 414px wide, under the 640px where the popup has
 * one month, so the window is set first and put back after (viewport.ts). Elsewhere the window
 * already has its size, and the play runs as it is.
 */
async function atSize(width: number, height: number, play: () => Promise<void>) {
  const ran = await withViewport(async (viewport) => {
    await viewport.set(width, height);
    await play();
    return true;
  });
  if (ran !== true) await play();
}

type User = NonNullable<Awaited<ReturnType<typeof realUserEvent>>> | typeof userEvent;

/** Opens the popup with a press on the button; the focus goes to `focus` in the calendar. */
async function openWithTheButton(user: User, root: HTMLElement, focus: string) {
  await user.click(within(root).getByRole('button', { name: 'Chọn khoảng ngày' }));
  const popup = popupIn(root);
  await waitFor(() => expect(popup.matches(':popover-open')).toBe(true));
  await waitFor(() => expect(dayIn(popup, focus)).toHaveFocus());
  return popup;
}

/** Opens the popup with Alt+↓ in the input that has the focus; the focus goes to `focus`. */
async function openWithTheKeys(user: User, root: HTMLElement, focus: string) {
  await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
  const popup = popupIn(root);
  await waitFor(() => expect(popup.matches(':popover-open')).toBe(true));
  await waitFor(() => expect(dayIn(popup, focus)).toHaveFocus());
  return popup;
}

/**
 * Shift+Tab from the grid back to `target`: the presets come before the months in the Tab order, and
 * the month buttons between them (one or two, as `min` and `max` leave them) are passed.
 */
async function shiftTabTo(user: User, target: HTMLElement) {
  for (let step = 0; step < 4 && document.activeElement !== target; step += 1) {
    await user.keyboard('{Shift>}{Tab}{/Shift}');
  }
  await waitFor(() => expect(target).toHaveFocus());
}

/** Keeps what a form submits on the form, for the play to read: the page of a story does not navigate. */
function keepWhatIsSent(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  event.currentTarget.dataset.sent = JSON.stringify([data.get('from'), data.get('to')]);
}

/** R1 (a) and (b): empty, and a leave from the 17th to the 21st. */
export const RangeFields: Story = {
  render: (args) => (
    <div
      style={{
        placeSelf: 'start',
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 264px)',
        gap: 20,
        alignItems: 'start',
      }}
    >
      <Field label="Nghỉ phép" style={field}>
        <DateRangePicker {...args} {...R1} />
      </Field>
      <Field label="Nghỉ phép" style={field}>
        <DateRangePicker {...args} {...R1} defaultValue={['2026-11-17', '2026-11-21']} />
      </Field>
    </div>
  ),
  play: ({ canvas, canvasElement }) =>
    atSize(1280, 720, async () => {
      const roots = Array.from(
        canvasElement.querySelectorAll<HTMLElement>('.flg-date-range-picker'),
      );
      await expect(roots).toHaveLength(2);
      // Each input is named by the Field and by its hidden end.
      await expect(canvas.getAllByRole('textbox', { name: 'Nghỉ phép Ngày bắt đầu' })).toHaveLength(
        2,
      );
      await expect(
        canvas.getAllByRole('textbox', { name: 'Nghỉ phép Ngày kết thúc' }),
      ).toHaveLength(2);
      for (const root of roots) {
        const frame = frameIn(root).getBoundingClientRect();
        await expect(Math.round(frame.width)).toBe(264);
        for (const input of [startIn(root), endIn(root)]) {
          await expect(Math.round(input.getBoundingClientRect().width)).toBe(80);
          await expect(getComputedStyle(input).fontVariantNumeric).toBe('tabular-nums');
          await expect(input).toHaveAttribute('placeholder', 'dd/mm/yyyy');
          // No input has the focus, and the popup is closed: no bar.
          await expect(input).not.toHaveAttribute('data-next');
        }
        const arrow = root.querySelector('.flg-date-range-arrow > svg')!;
        await expect(rounded(arrow.getBoundingClientRect())).toEqual({ w: 14, h: 14 });
        // The calendar button, at the end of the frame: its 11px of padding and its 1px border.
        const button = root.querySelector('.flg-date-picker-button')!;
        const box = button.getBoundingClientRect();
        await expect(rounded(box)).toEqual({ w: 24, h: 24 });
        near(box.right, frame.right - 12, 0.5, 'the button ends the frame');
        await expect(button.querySelector('rect')).not.toBeNull();
        // A closed popup is not drawn.
        await expect(getComputedStyle(popupIn(root)).display).toBe('none');
      }
      await expect(startIn(roots[0]!)).toHaveValue('');
      await expect(endIn(roots[0]!)).toHaveValue('');
      await expect(startIn(roots[1]!)).toHaveValue('17/11/2026');
      await expect(endIn(roots[1]!)).toHaveValue('21/11/2026');
    }),
};

/**
 * R1 (c): the sales filter open on a wide screen, the presets in a column beside two months, "this
 * month" chosen. The bar is under the start input, which the next press sets.
 */
export const RangeOpenPresets: Story = {
  // The popup exists only once the play has opened it.
  tags: ['visual-after-play'],
  render: (args) => (
    <div style={wideRoom}>
      <Field label="Khoảng ngày" style={field}>
        <DateRangePicker
          {...args}
          {...R1}
          defaultValue={['2026-11-01', '2026-11-30']}
          presets={PRESETS}
        />
      </Field>
    </div>
  ),
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const root = rootIn(canvasElement);
      const popup = await openWithTheButton(user, root, '2026-11-01');
      // The picture is of the popup, not of a focus ring.
      (document.activeElement as HTMLElement | null)?.blur();
      await settled(popup);

      // Under the frame, 6px away, lined up with its start: the column, the line and two months side
      // by side, 12px apart. 12 + 128 + 12 + 1 + 12 + 524 + 12 and the two borders.
      await expect(popup).toHaveAttribute('data-layout', 'wide');
      const frame = frameIn(root).getBoundingClientRect();
      const box = popup.getBoundingClientRect();
      near(box.width, 703, 0.5, 'the popup is as wide as its parts');
      await expect(Math.round(box.top - frame.bottom)).toBe(6);
      await expect(Math.round(box.left)).toBe(Math.round(frame.left));
      await expect(getComputedStyle(popup).display).toBe('flex');
      await expect(getComputedStyle(popup).gap).toBe('12px');

      // The column of presets: 128px, rows of 29px, the check on "this month" only.
      const list = listIn(popup);
      await expect(Math.round(list.getBoundingClientRect().width)).toBe(128);
      const options = optionsIn(list);
      await expect(options).toHaveLength(9);
      for (const option of options) {
        await expect(Math.round(option.getBoundingClientRect().height)).toBe(29);
      }
      const chosen = optionIn(list, 'Tháng này');
      await expect(chosen).toHaveAttribute('aria-selected', 'true');
      await expect(list.querySelectorAll('[aria-selected="true"]')).toHaveLength(1);
      await expect(list.querySelectorAll('.flg-menu-item-icon svg')).toHaveLength(1);
      await expect(chosen.querySelector('.flg-menu-item-icon svg')).not.toBeNull();
      // The column has no focus: no keyboard row.
      await expect(list.querySelectorAll('[data-highlighted]')).toHaveLength(0);

      // The line between the column and the months, as tall as the popup's content.
      const calendar = popup.querySelector('.flg-calendar')!.getBoundingClientRect();
      const line = popup.querySelector('.flg-divider')!.getBoundingClientRect();
      await expect(Math.round(line.width)).toBe(1);
      near(line.height, calendar.height, 0.5, 'the line is as tall as the months');

      // Two months of 252px, 20px apart; the range is November, and December has no band.
      const [november, december] = monthsIn(popup) as [HTMLElement, HTMLElement];
      await expect(Math.round(november.getBoundingClientRect().width)).toBe(252);
      await expect(Math.round(december.getBoundingClientRect().width)).toBe(252);
      await expect(
        Math.round(december.getBoundingClientRect().left - november.getBoundingClientRect().right),
      ).toBe(20);
      await expect(cellIn(popup, '2026-11-01')).toHaveAttribute('data-range', 'start');
      await expect(cellIn(popup, '2026-11-30')).toHaveAttribute('data-range', 'end');
      await expect(december.querySelectorAll('td[data-range]')).toHaveLength(0);

      await expect(startIn(root)).toHaveAttribute('data-next');
      await expect(endIn(root)).not.toHaveAttribute('data-next');
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/**
 * R1 (d): a leave of 14 days at most. The 17th is pressed and the pointer is on the 21st: the band
 * of the preview runs to it, and the days that would make the range longer than 14 days are locked,
 * on both sides of the 17th. The bar is under the end input, which the next press sets.
 */
export const RangeMaxDays: Story = {
  tags: ['visual-after-play'],
  render: (args) => (
    <div style={wideRoom}>
      <Field label="Nghỉ phép" style={field}>
        <DateRangePicker {...args} {...R1} maxDays={14} />
      </Field>
    </div>
  ),
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      // A real pointer where the browser can drive one: the harness moves the real mouse to the day
      // marked below for the shot, and a real move is what a user makes.
      const user = (await realUserEvent()) ?? userEvent;
      const root = rootIn(canvasElement);
      const popup = await openWithTheButton(user, root, '2026-11-14');
      await user.click(dayIn(popup, '2026-11-17'));
      await waitFor(() => expect(startIn(root)).toHaveValue('17/11/2026'));
      // The picture is of the pointer, not of a focus ring; a day that loses the focus stops
      // pointing, so this comes before the pointer moves.
      (document.activeElement as HTMLElement | null)?.blur();
      const hovered = dayIn(popup, '2026-11-21');
      hovered.setAttribute('data-visual-hover', '');
      await user.hover(hovered);
      await waitFor(() => expect(datesWhere(popup, '[data-preview]')).toEqual(nov(17, 21)));
      await settled(popup);

      // Two months and no presets: 12 + 524 + 12 and the two borders.
      near(popup.getBoundingClientRect().width, 550, 0.5, 'the popup is as wide as two months');
      // The start pressed shows in the start input; the end input is empty, with the bar.
      await expect(startIn(root)).toHaveValue('17/11/2026');
      await expect(endIn(root)).toHaveValue('');
      await expect(endIn(root)).toHaveAttribute('data-next');
      await expect(startIn(root)).not.toHaveAttribute('data-next');
      if (!forcedColors()) await expect(getComputedStyle(endIn(root)).boxShadow).toContain('inset');
      // The 4th and the 30th are the farthest days a range of 14 days reaches from the 17th.
      for (const date of ['2026-11-01', '2026-11-02', '2026-11-03']) {
        await expect(dayIn(popup, date)).toHaveAttribute('aria-disabled', 'true');
      }
      for (const date of ['2026-11-04', '2026-11-30']) {
        await expect(dayIn(popup, date)).not.toHaveAttribute('aria-disabled');
      }
      const december = Array.from(monthsIn(popup)[1]!.querySelectorAll('button[data-date]'));
      await expect(december).toHaveLength(31);
      for (const day of december) await expect(day).toHaveAttribute('aria-disabled', 'true');
      await expect(popup.querySelectorAll('td[aria-selected="true"]')).toHaveLength(1);
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/** R1 (f): the keyboard focus on the end input of a leave: the ring, the accent edge and the bar. */
export const RangeEndFocus: Story = {
  // The focus exists only once the play has put it there.
  tags: ['visual-after-play'],
  render: (args) => (
    <div style={column}>
      <Field label="Nghỉ phép" style={field}>
        <DateRangePicker {...args} {...R1} defaultValue={['2026-11-17', '2026-11-21']} />
      </Field>
    </div>
  ),
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      const root = rootIn(canvasElement);
      const end = endIn(root);
      const frame = frameIn(root);
      end.focus();
      // With a start, the end input with the focus is the one the next press on the calendar sets.
      await waitFor(() => expect(end).toHaveAttribute('data-next'));
      await settled(frame);
      await expect(startIn(root)).not.toHaveAttribute('data-next');
      await expect(end.matches(':focus-visible')).toBe(true);
      if (ringIsAShadow()) await expect(getComputedStyle(frame).boxShadow).not.toBe('none');
      if (!forcedColors()) {
        await expect(getComputedStyle(frame).borderTopColor).toBe(
          resolveColor(frame, 'var(--flg-accent-solid)'),
        );
      }
    }),
};

/**
 * Not in the mockup: from 640px to 767px the popup has two months, and the presets are a row of chips
 * above them, as on a phone.
 */
export const RangeMedium: Story = {
  tags: ['visual-after-play', 'viewport-700x720'],
  render: (args) => (
    <div style={mediumRoom}>
      <Field label="Khoảng ngày" style={field}>
        <DateRangePicker
          {...args}
          {...R1}
          defaultValue={['2026-11-01', '2026-11-30']}
          presets={PRESETS}
        />
      </Field>
    </div>
  ),
  play: ({ canvasElement }) =>
    atSize(700, 720, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const root = rootIn(canvasElement);
      const popup = await openWithTheButton(user, root, '2026-11-01');
      (document.activeElement as HTMLElement | null)?.blur();
      await settled(popup);
      await expect(popup).toHaveAttribute('data-layout', 'medium');
      // The row of chips adds nothing to the width: the popup is as wide as two months.
      near(popup.getBoundingClientRect().width, 550, 0.5, 'the popup is as wide as two months');
      await expect(getComputedStyle(popup).flexDirection).toBe('column');
      await expect(monthsIn(popup)).toHaveLength(2);
      await expect(popup.querySelector('[role="listbox"]')).toBeNull();
      await expect(popup.querySelector('.flg-divider')).toBeNull();
      // The chips are above the months, 12px from them.
      const calendar = popup.querySelector('.flg-calendar')!.getBoundingClientRect();
      const chosen = chipIn(popup, 'Tháng này');
      near(
        calendar.top - chosen.getBoundingClientRect().bottom,
        12,
        0.5,
        'the chips over the months',
      );
      for (const chip of popup.querySelectorAll('.flg-date-range-chip')) {
        await expect(Math.round(chip.getBoundingClientRect().height)).toBe(26);
      }
      await expect(chosen).toHaveAttribute('aria-pressed', 'true');
      await expect(popup.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1);
      await expect(getComputedStyle(chosen).paddingLeft).toBe('8px');
      await expect(rounded(chosen.querySelector('svg')!.getBoundingClientRect())).toEqual({
        w: 13,
        h: 13,
      });
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/**
 * R1 (e): on a phone the popup is the 278px of a DatePicker with one month, which shows the days of
 * the months around it, and the chips scroll sideways with the chosen one in view.
 */
export const RangePhone: Story = {
  tags: ['visual-after-play', 'viewport-360x800'],
  render: (args) => (
    <div style={phoneRoom}>
      <Field label="Khoảng ngày" style={{ width: '100%' }}>
        <DateRangePicker
          {...args}
          {...R1}
          defaultValue={['2026-11-01', '2026-11-30']}
          presets={PRESETS}
        />
      </Field>
    </div>
  ),
  play: ({ canvasElement }) =>
    atSize(360, 800, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const root = rootIn(canvasElement);
      const popup = await openWithTheButton(user, root, '2026-11-01');
      (document.activeElement as HTMLElement | null)?.blur();
      await settled(popup);
      await expect(popup).toHaveAttribute('data-layout', 'phone');
      await expect(Math.round(popup.getBoundingClientRect().width)).toBe(278);
      await expect(popup.querySelectorAll('[role="grid"]')).toHaveLength(1);
      await expect(monthsIn(popup)).toHaveLength(0);
      const outside = popup.querySelector<HTMLElement>('[data-outside]')!;
      await expect(getComputedStyle(outside).visibility).toBe('visible');
      // The chosen chip is in the row's view, which is scrolled away from its start to show it.
      const row = rowOfChips(popup);
      const box = row.getBoundingClientRect();
      const chip = chipIn(popup, 'Tháng này').getBoundingClientRect();
      await expect(chip.left).toBeGreaterThanOrEqual(box.left);
      await expect(chip.right).toBeLessThanOrEqual(box.right);
      await expect(row).not.toHaveAttribute('data-at-start');
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/** A parent that keeps its range whatever the user chooses (a leave that overlaps another, say). */
const KEPT: CalendarRange = ['2026-11-17', '2026-11-21'];
const refuse = () => {};

/**
 * Typed dates: the wrong way round they change places, one alone stops the form, and Enter in the
 * end input submits both in order before React has rendered them, a refused range too, as a
 * DatePicker submits the date Enter read.
 */
export const TypedRange: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={column}>
      <form aria-label="Nghỉ phép" onSubmit={keepWhatIsSent}>
        <DateRangePicker {...args} {...R1} aria-label="Nghỉ phép" startName="from" endName="to" />
        <button type="submit">Gửi</button>
      </form>
      <form aria-label="Nghỉ phép trùng" onSubmit={keepWhatIsSent}>
        <DateRangePicker
          {...R1}
          aria-label="Nghỉ phép trùng"
          startName="from"
          endName="to"
          value={KEPT}
          onValueChange={refuse}
        />
        <button type="submit">Gửi</button>
      </form>
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const [form, refusing] = Array.from(canvasElement.querySelectorAll('form')) as [
      HTMLFormElement,
      HTMLFormElement,
    ];
    const start = startIn(form);
    const end = endIn(form);
    const send = within(form).getByRole('button', { name: 'Gửi' });

    // Typed the wrong way round: the end is read when the focus leaves the control, not when it goes
    // on to the calendar button, and the two dates change places.
    await real.click(start);
    await real.keyboard('21/11/2026');
    await real.tab();
    await expect(end).toHaveFocus();
    await real.keyboard('17/11/2026');
    await real.tab();
    await expect(within(form).getByRole('button', { name: 'Chọn khoảng ngày' })).toHaveFocus();
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await real.tab();
    await expect(send).toHaveFocus();
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalledTimes(1));
    await expect(args.onValueChange).toHaveBeenLastCalledWith(['2026-11-17', '2026-11-21']);
    await expect(start).toHaveValue('17/11/2026');
    await expect(end).toHaveValue('21/11/2026');
    await expect(hiddenIn(form, 'from')).toHaveValue('2026-11-17');
    await expect(hiddenIn(form, 'to')).toHaveValue('2026-11-21');

    // One date alone, and Tab out: the empty input says so, and the form does not submit, neither on
    // Enter nor from its button (the browser's own check).
    await real.click(end);
    await real.clear(end);
    await real.tab();
    await real.tab();
    await expect(send).toHaveFocus();
    await waitFor(() => expect(end).toHaveAttribute('aria-invalid', 'true'));
    await expect(start).not.toHaveAttribute('aria-invalid');
    await waitFor(() =>
      expect(form.querySelector('.flg-field-error')).toHaveTextContent('Nhập đủ hai ngày'),
    );
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await real.click(start);
    await real.keyboard('{Enter}');
    await real.click(send);
    await delay(50);
    await expect(form.dataset.sent).toBeUndefined();
    await expect(form.checkValidity()).toBe(false);

    // Typed the wrong way round once more, and Enter in the end input: the form submits both dates in
    // order at once, from the hidden inputs, which held the range before.
    await real.click(start);
    await real.clear(start);
    await real.keyboard('25/11/2026');
    await real.click(end);
    await real.keyboard('20/11/2026{Enter}');
    await waitFor(() => expect(form.dataset.sent).toBeDefined());
    await expect(JSON.parse(form.dataset.sent!)).toEqual(['2026-11-20', '2026-11-25']);
    await expect(args.onValueChange).toHaveBeenLastCalledWith(['2026-11-20', '2026-11-25']);
    await expect(start).toHaveValue('20/11/2026');
    await expect(end).toHaveValue('25/11/2026');
    await expect(form.querySelector('.flg-field-error')).toBeNull();

    // A parent that refuses the range: Enter submits the range it read, as a DatePicker submits the
    // date, in every engine; a task later both inputs show the parent's range again.
    const refusedEnd = endIn(refusing);
    await real.click(refusedEnd);
    await real.clear(refusedEnd);
    await real.keyboard('25/11/2026{Enter}');
    await waitFor(() => expect(refusing.dataset.sent).toBeDefined());
    await expect(JSON.parse(refusing.dataset.sent!)).toEqual(['2026-11-17', '2026-11-25']);
    await waitFor(() => expect(refusedEnd).toHaveValue('21/11/2026'));
    await expect(startIn(refusing)).toHaveValue('17/11/2026');
    await expect(hiddenIn(refusing, 'from')).toHaveValue('2026-11-17');
    await expect(hiddenIn(refusing, 'to')).toHaveValue('2026-11-21');
  },
};

/**
 * The popup by the width of the window: a phone, a medium screen and a wide one. A resize while it is
 * open changes its layout, and the focus stays on its day.
 */
export const Layouts: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={column}>
      <DateRangePicker
        {...args}
        {...R1}
        aria-label="Khoảng ngày"
        defaultValue={['2026-11-01', '2026-11-30']}
        presets={PRESETS}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = rootIn(canvasElement);
    await withViewport(async (viewport) => {
      for (const { width, layout, grids, column: hasColumn, chips } of [
        { width: 390, layout: 'phone', grids: 1, column: false, chips: true },
        { width: 700, layout: 'medium', grids: 2, column: false, chips: true },
        { width: 1280, layout: 'wide', grids: 2, column: true, chips: false },
      ]) {
        await viewport.set(width, 800);
        const popup = await openWithTheButton(real, root, '2026-11-01');
        await expect(popup).toHaveAttribute('data-layout', layout);
        await expect(popup.querySelectorAll('[role="grid"]')).toHaveLength(grids);
        await expect(popup.querySelector('[role="listbox"]') !== null).toBe(hasColumn);
        await expect(popup.querySelector('.flg-date-range-chips') !== null).toBe(chips);
        await real.keyboard('{Escape}');
        await waitFor(() => expect(isShown(root)).toBe(false));
      }

      // Open on a medium screen, the focus on a day of the right month, then narrowed to a phone:
      // one month, that day's, and the focus still on the day.
      await viewport.set(700, 800);
      const popup = await openWithTheButton(real, root, '2026-11-01');
      await real.keyboard('{PageDown}');
      await waitFor(() => expect(dayIn(popup, '2026-12-01')).toHaveFocus());
      await viewport.set(390, 800);
      await waitFor(() => expect(popup).toHaveAttribute('data-layout', 'phone'));
      await expect(popup.querySelectorAll('[role="grid"]')).toHaveLength(1);
      await waitFor(() => expect(dayIn(popup, '2026-12-01')).toHaveFocus());
      // Widened again, past the presets column: two months, the focus still there.
      await viewport.set(1280, 800);
      await waitFor(() => expect(popup).toHaveAttribute('data-layout', 'wide'));
      await waitFor(() => expect(dayIn(popup, '2026-12-01')).toHaveFocus());
      await real.keyboard('{Escape}');
      await waitFor(() => expect(isShown(root)).toBe(false));
    });
  },
};

/**
 * Opened from the end input, the start of the range waits: a press after it ends the range there and
 * closes, the focus back on the end input; a press before it is a new start.
 */
export const OpenFromEnd: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={column}>
      <DateRangePicker
        {...args}
        {...R1}
        aria-label="Nghỉ phép"
        defaultValue={['2026-11-17', '2026-11-21']}
      />
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = rootIn(canvasElement);
    const start = startIn(root);
    const end = endIn(root);
    await real.click(end);
    // The focus goes to the end of the range, and the bar stays under the end input.
    const popup = await openWithTheKeys(real, root, '2026-11-21');
    await expect(end).toHaveAttribute('data-next');
    await expect(start).toHaveValue('17/11/2026');
    await real.click(dayIn(popup, '2026-11-25'));
    await waitFor(() => expect(isShown(root)).toBe(false));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenLastCalledWith(['2026-11-17', '2026-11-25']);
    await waitFor(() => expect(end).toHaveFocus());
    await expect(end).toHaveValue('25/11/2026');

    // A press before the start is a new start: it shows in the start input, the end empties, and
    // the popup stays open for the end.
    await openWithTheKeys(real, root, '2026-11-25');
    await real.click(dayIn(popup, '2026-11-10'));
    await waitFor(() => expect(start).toHaveValue('10/11/2026'));
    await expect(end).toHaveValue('');
    await expect(end).toHaveAttribute('data-next');
    await expect(isShown(root)).toBe(true);
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await real.click(dayIn(popup, '2026-11-12'));
    await waitFor(() => expect(isShown(root)).toBe(false));
    await expect(args.onValueChange).toHaveBeenLastCalledWith(['2026-11-10', '2026-11-12']);
    await waitFor(() => expect(end).toHaveFocus());
    await expect(start).toHaveValue('10/11/2026');
    await expect(end).toHaveValue('12/11/2026');
  },
};

/**
 * The keys with `maxDays`: the arrows reach a day the length locks, and Enter on it does nothing; the
 * real Esc drops the start just pressed and leaves the popup open, and the next one closes it.
 */
export const KeysAndLocks: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={column}>
      <DateRangePicker {...args} {...R1} aria-label="Nghỉ phép" maxDays={14} />
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = rootIn(canvasElement);
    const start = startIn(root);
    await real.click(start);
    const popup = await openWithTheKeys(real, root, '2026-11-14');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(start).toHaveValue('14/11/2026'));
    await expect(endIn(root)).toHaveAttribute('data-next');
    // The 28th would make 15 days.
    await real.keyboard('{ArrowDown}{ArrowDown}');
    const locked = dayIn(popup, '2026-11-28');
    await expect(locked).toHaveFocus();
    await expect(locked).toHaveAttribute('aria-disabled', 'true');
    await expect(dayIn(popup, '2026-11-27')).not.toHaveAttribute('aria-disabled');
    await real.keyboard('{Enter}');
    await delay(50);
    await expect(isShown(root)).toBe(true);
    await expect(start).toHaveValue('14/11/2026');
    await expect(args.onValueChange).not.toHaveBeenCalled();
    // The first Esc drops the start: nothing is locked, the popup stays open.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(start).toHaveValue(''));
    await expect(locked).not.toHaveAttribute('aria-disabled');
    await delay(50);
    await expect(isShown(root)).toBe(true);
    await expect(locked).toHaveFocus();
    // The second closes it, and the focus goes back to the start input.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(isShown(root)).toBe(false));
    await waitFor(() => expect(start).toHaveFocus());
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

/**
 * The keys of the presets column on a wide screen: it is a Tab stop before the months; the arrows,
 * Home and End move its keyboard row through every preset, locked ones too; Enter and Space apply
 * one that is not locked, close, and give the focus back to the input. Esc there drops a start that
 * waits, as in the calendar.
 */
export const PresetKeys: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={wideRoom}>
      {/* `max` locks the presets that reach past the 20th: this month, this quarter, this year. */}
      <DateRangePicker {...args} {...R1} aria-label="Doanh số" presets={PRESETS} max="2026-11-20" />
    </div>
  ),
  play: ({ canvasElement, args }) =>
    atSize(1280, 720, async () => {
      const real = await realUserEvent();
      if (!real) return;
      const root = rootIn(canvasElement);
      const start = startIn(root);
      const toTheColumn = async (focus: string) => {
        const popup = await openWithTheKeys(real, root, focus);
        await shiftTabTo(real, listIn(popup));
        return listIn(popup);
      };
      const keyboardRow = (list: HTMLElement) => list.querySelector('[data-highlighted]');
      await real.click(start);
      const list = await toTheColumn('2026-11-14');
      const options = optionsIn(list);
      // With no preset chosen the keyboard row starts on the first.
      await expect(keyboardRow(list)).toBe(options[0]);
      await expect(list).toHaveAttribute('aria-activedescendant', options[0]!.id);
      await real.keyboard('{ArrowDown}');
      await expect(keyboardRow(list)).toBe(options[1]);
      await expect(list).toHaveAttribute('aria-activedescendant', options[1]!.id);
      // End reaches the last, which is locked; Enter on it does nothing.
      await real.keyboard('{End}');
      await expect(keyboardRow(list)).toBe(options[8]);
      await expect(options[8]).toHaveAttribute('aria-disabled', 'true');
      await real.keyboard('{Enter}');
      await delay(50);
      await expect(isShown(root)).toBe(true);
      await expect(args.onValueChange).not.toHaveBeenCalled();
      await real.keyboard('{Home}');
      await expect(keyboardRow(list)).toBe(options[0]);
      await real.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
      await expect(keyboardRow(list)).toHaveTextContent('Tuần này');
      await real.keyboard('{Enter}');
      await waitFor(() => expect(isShown(root)).toBe(false));
      await expect(args.onValueChange).toHaveBeenLastCalledWith(['2026-11-09', '2026-11-15']);
      await waitFor(() => expect(start).toHaveFocus());
      await expect(start).toHaveValue('09/11/2026');
      await expect(endIn(root)).toHaveValue('15/11/2026');

      // Open again: the keyboard row starts on the chosen preset, crosses a locked one, and Space
      // applies as Enter does.
      const again = await toTheColumn('2026-11-09');
      await expect(keyboardRow(again)).toHaveTextContent('Tuần này');
      await expect(keyboardRow(again)).toHaveAttribute('aria-selected', 'true');
      await real.keyboard('{ArrowDown}');
      await expect(keyboardRow(again)).toHaveTextContent('Tháng này');
      await expect(keyboardRow(again)).toHaveAttribute('aria-disabled', 'true');
      await real.keyboard('{ArrowDown}');
      await expect(keyboardRow(again)).toHaveTextContent('Tháng trước');
      await real.keyboard(' ');
      await waitFor(() => expect(isShown(root)).toBe(false));
      await expect(args.onValueChange).toHaveBeenCalledTimes(2);
      await expect(args.onValueChange).toHaveBeenLastCalledWith(['2026-10-01', '2026-10-31']);
      await waitFor(() => expect(start).toHaveFocus());

      // Esc in the column while a pressed start waits drops the start, and the popup stays open;
      // the next Esc closes it.
      const third = await openWithTheKeys(real, root, '2026-10-01');
      await real.keyboard('{ArrowRight}{Enter}');
      await expect(start).toHaveValue('02/10/2026');
      await expect(endIn(root)).toHaveValue('');
      await shiftTabTo(real, listIn(third));
      await real.keyboard('{Escape}');
      await delay(50);
      await expect(isShown(root)).toBe(true);
      await expect(start).toHaveValue('01/10/2026');
      await expect(endIn(root)).toHaveValue('31/10/2026');
      await real.keyboard('{Escape}');
      await waitFor(() => expect(isShown(root)).toBe(false));
      await waitFor(() => expect(start).toHaveFocus());
      await expect(args.onValueChange).toHaveBeenCalledTimes(2);
    }),
};

/**
 * The focus ring of every part the keyboard reaches: the frame around either input, the keyboard row
 * of the presets column, a chip (at 700px), a day. A popup that closes draws nothing.
 */
export const FocusRings: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={wideRoom}>
      <button type="button">Trước</button>
      <DateRangePicker
        {...args}
        {...R1}
        aria-label="Doanh số"
        defaultValue={['2026-11-01', '2026-11-30']}
        presets={PRESETS}
      />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = rootIn(canvasElement);
    const frame = frameIn(root);
    const popup = popupIn(root);
    /** The ring of the theme is a shadow; its outline is transparent until a mode gives it a colour. */
    const showsTheRing = async (element: Element, what: string) => {
      await expect(element.matches(':focus-visible'), `${what} has the keyboard focus`).toBe(true);
      await settled(element);
      await expect(getComputedStyle(element).boxShadow, `${what} shows the ring`).not.toBe('none');
    };
    await withViewport(async (viewport) => {
      await viewport.set(1280, 720);
      await real.click(canvas.getByRole('button', { name: 'Trước' }));
      await real.tab();
      await expect(startIn(root)).toHaveFocus();
      await expect(startIn(root).matches(':focus-visible')).toBe(true);
      await settled(frame);
      await expect(getComputedStyle(frame).boxShadow, 'the frame around the start').not.toBe(
        'none',
      );
      await real.tab();
      await expect(endIn(root)).toHaveFocus();
      await settled(frame);
      await expect(getComputedStyle(frame).boxShadow, 'the frame around the end').not.toBe('none');

      // Opened from the end input, the focus is on the last day.
      await openWithTheKeys(real, root, '2026-11-30');
      await showsTheRing(dayIn(popup, '2026-11-30'), 'the day');
      const list = listIn(popup);
      await shiftTabTo(real, list);
      await expect(list.matches(':focus-visible')).toBe(true);
      const row = list.querySelector<HTMLElement>('[data-highlighted]')!;
      await expect(row).toHaveTextContent('Tháng này');
      await settled(row);
      await expect(getComputedStyle(row).boxShadow, 'the keyboard row').not.toBe('none');
      await expect(getComputedStyle(row).outlineStyle).toBe('solid');
      await expect(getComputedStyle(list).boxShadow).toBe('none');
      await real.keyboard('{Escape}');
      await waitFor(() => expect(isShown(root)).toBe(false));
      await expect(getComputedStyle(popup).display).toBe('none');

      // At 700px the presets are chips, before the months in the Tab order.
      await viewport.set(700, 720);
      await waitFor(() => expect(endIn(root)).toHaveFocus());
      await openWithTheKeys(real, root, '2026-11-30');
      const chip = chipIn(popup, 'Năm nay');
      await shiftTabTo(real, chip);
      await showsTheRing(chip, 'the chip');
      await real.keyboard('{Escape}');
      await waitFor(() => expect(isShown(root)).toBe(false));
      await expect(getComputedStyle(popup).display).toBe('none');
    });
  },
};

/** The pointer on the presets column: a hover tints a row and leaves the keyboard row; a press applies. */
export const Pointer: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={wideRoom}>
      <DateRangePicker
        {...args}
        {...R1}
        aria-label="Doanh số"
        defaultValue={['2026-11-01', '2026-11-30']}
        presets={PRESETS}
      />
    </div>
  ),
  play: ({ canvasElement, args }) =>
    atSize(1280, 720, async () => {
      const real = await realUserEvent();
      if (!real) return;
      const root = rootIn(canvasElement);
      const popup = await openWithTheButton(real, root, '2026-11-01');
      // The column from the keyboard, its row on the chosen preset.
      const list = listIn(popup);
      await shiftTabTo(real, list);
      const chosen = optionIn(list, 'Tháng này');
      await expect(chosen).toHaveAttribute('data-highlighted');
      // A hover gives the row under the pointer a background and leaves the keyboard row where it is.
      const hovered = optionIn(list, '7 ngày qua');
      await real.hover(hovered);
      await waitFor(() =>
        expect(getComputedStyle(hovered).backgroundColor).not.toMatch(TRANSPARENT),
      );
      await expect(hovered).not.toHaveAttribute('data-highlighted');
      await expect(list.querySelectorAll('[data-highlighted]')).toHaveLength(1);
      await expect(list).toHaveAttribute('aria-activedescendant', chosen.id);
      // A press applies the preset, closes, and gives the focus back to the input.
      await real.click(hovered);
      await waitFor(() => expect(isShown(root)).toBe(false));
      await expect(args.onValueChange).toHaveBeenCalledTimes(1);
      await expect(args.onValueChange).toHaveBeenLastCalledWith(['2026-11-08', '2026-11-14']);
      await waitFor(() => expect(startIn(root)).toHaveFocus());
      await expect(startIn(root)).toHaveValue('08/11/2026');
      await expect(endIn(root)).toHaveValue('14/11/2026');
    }),
};

/** In a modal Dialog: the first Esc closes only the popup, the second closes the Dialog. */
export const InADialog: Story = {
  tags: ['no-visual'],
  render: () => (
    <Dialog>
      <DialogTrigger variant="secondary">Xin nghỉ phép</DialogTrigger>
      <DialogContent size="sm">
        <DialogTitle>Xin nghỉ phép</DialogTitle>
        <Field label="Nghỉ phép">
          <DateRangePicker {...R1} defaultValue={['2026-11-17', '2026-11-21']} />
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
    await real.click(canvas.getByRole('button', { name: 'Xin nghỉ phép' }));
    const dialog = canvasElement.querySelector('dialog')!;
    await waitFor(() => expect(dialog.open).toBe(true));
    const start = within(dialog).getByRole<HTMLInputElement>('textbox', {
      name: 'Nghỉ phép Ngày bắt đầu',
    });
    await real.click(start);
    await openWithTheKeys(real, dialog, '2026-11-17');
    // The first Esc closes the topmost layer, the popup: the Dialog stays, the focus is the input's.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(isShown(dialog)).toBe(false));
    await delay(50);
    await expect(dialog.open).toBe(true);
    await waitFor(() => expect(start).toHaveFocus());
    await expect(start).toHaveValue('17/11/2026');
    // The second has no popup left to close, so it closes the Dialog.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(dialog.open).toBe(false));
  },
};
