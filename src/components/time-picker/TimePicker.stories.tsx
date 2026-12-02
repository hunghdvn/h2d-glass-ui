import type { Meta, StoryObj } from '@storybook/react-vite';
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
import { TimePicker } from './TimePicker';
import type { TimePickerLabels } from './TimePicker';

const meta = {
  title: 'Components/TimePicker',
  component: TimePicker,
  args: { onValueChange: fn(), onOpenChange: fn() },
  parameters: { stage: 'viewport' },
} satisfies Meta<typeof TimePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The words of the mockup (T1), which is in Vietnamese. */
const VI: TimePickerLabels = {
  openList: 'Chọn giờ',
  list: 'Chọn giờ',
  invalidTime: 'Giờ không hợp lệ',
  unavailableTime: 'Giờ này không chọn được',
};

const column = { placeSelf: 'start', display: 'grid', gap: 12, width: 200 } as const;
/**
 * A look story that opens the list reserves room under the field: the list is in the top layer and
 * adds nothing to the height of the stage, which is all the visual harness shoots.
 */
const room = { ...column, minHeight: 400, alignContent: 'start' } as const;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** What Intl puts between the time and the day period (U+202F in current ICU) as a plain space. */
const n = (text: string) => text.replace(/\s/g, ' ');

/** The list of the TimePicker in `root`, and whether the browser shows it. */
const listIn = (root: HTMLElement) => root.querySelector<HTMLElement>('.flg-time-list')!;
const isShown = (root: HTMLElement) => listIn(root).matches(':popover-open');
const rowIn = (root: HTMLElement, slot: string) =>
  root.querySelector<HTMLElement>(`[data-time="${slot}"]`)!;
const hiddenIn = (root: HTMLElement) =>
  root.querySelector<HTMLInputElement>('input[type="hidden"]')!;

/** Puts the whole text into an input in one insertion, as a paste does (a keyboard cannot type U+202F). */
function pasteInto(input: HTMLInputElement, text: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
  input.dispatchEvent(
    new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: text }),
  );
}

const rounded = (box: DOMRect) => ({ w: Math.round(box.width), h: Math.round(box.height) });

const near = (actual: number, expected: number, tolerance = 0.5, what = 'distance') =>
  expect(Math.abs(actual - expected), `${what}: ${actual} against ${expected}`).toBeLessThanOrEqual(
    tolerance,
  );

/**
 * The list of a look story ends inside the stage, out of its padding: the harness shoots the stage
 * alone, a list in the top layer adds nothing to the stage's height, and one that ran past it would
 * be cut in the baseline.
 */
async function endsInsideTheStage(canvasElement: HTMLElement, list: HTMLElement) {
  const stage = canvasElement.querySelector<HTMLElement>('[data-testid="flg-stage"]')!;
  const space =
    stage.getBoundingClientRect().bottom - parseFloat(getComputedStyle(stage).paddingBottom);
  await expect(
    list.getBoundingClientRect().bottom,
    'the list ends inside the stage',
  ).toBeLessThanOrEqual(space);
}

/** T1 (a), (b) and (e): empty, filled, and a time that cannot be read, said in the Field. */
export const TimeFields: Story = {
  render: () => (
    <div
      style={{
        placeSelf: 'start',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 200px)',
        gap: 16,
        alignItems: 'start',
      }}
    >
      <Field label="Giờ vào ca" style={{ width: 200 }}>
        <TimePicker locale="vi-VN" labels={VI} />
      </Field>
      <Field label="Giờ vào ca" style={{ width: 200 }}>
        <TimePicker locale="vi-VN" labels={VI} defaultValue="08:30" />
      </Field>
      <Field label="Giờ vào ca" style={{ width: 200 }}>
        <TimePicker locale="vi-VN" labels={VI} />
      </Field>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const inputs = canvas.getAllByRole<HTMLInputElement>('combobox', { name: 'Giờ vào ca' });
    await expect(inputs).toHaveLength(3);
    await user.click(inputs[2]!);
    await user.keyboard('25:70');
    await user.tab();
    for (const input of inputs) {
      await expect(Math.round(input.parentElement!.getBoundingClientRect().width)).toBe(200);
      await expect(input).toHaveAttribute('placeholder', 'hh:mm');
      await expect(getComputedStyle(input).fontVariantNumeric).toBe('tabular-nums');
      const button = input.parentElement!.querySelector('button')!;
      await expect(rounded(button.getBoundingClientRect())).toEqual({ w: 24, h: 24 });
      await expect(
        rounded(input.parentElement!.querySelector('svg')!.getBoundingClientRect()),
      ).toEqual({ w: 16, h: 16 });
    }
    await expect(inputs[1]).toHaveValue('08:30');
    await expect(inputs[2]).toHaveValue('25:70');
    await expect(inputs[0]).not.toHaveAttribute('aria-invalid');
    await expect(inputs[1]).not.toHaveAttribute('aria-invalid');
    await expect(inputs[2]).toHaveAttribute('aria-invalid', 'true');
    // A Field shows the message a render after the TimePicker has it.
    await waitFor(() =>
      expect(
        Array.from(canvasElement.querySelectorAll('.flg-field-error'), (one) => one.textContent),
      ).toEqual(['Giờ không hợp lệ']),
    );
    // The picture is of the fields, not of a focus ring.
    (document.activeElement as HTMLElement | null)?.blur();
    await expect(document.activeElement).toBe(document.body);
  },
};

/** T1 (c): 08:30 chosen, the keyboard on 09:00, the pointer on 10:00; opened by the arrow keys. */
export const TimeListOpen: Story = {
  // The row that gets the pointer exists only once the play has opened the list.
  tags: ['visual-after-play'],
  render: (args) => (
    <div style={room}>
      <Field label="Giờ vào ca" style={{ width: 200 }}>
        <TimePicker
          {...args}
          locale="vi-VN"
          labels={VI}
          min="06:00"
          max="22:00"
          defaultValue="08:30"
        />
      </Field>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const input = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Giờ vào ca' });
    input.focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    const list = listIn(canvasElement);
    await settled(list);
    const frame = input.parentElement!.getBoundingClientRect();
    const box = list.getBoundingClientRect();
    // Under the frame, 6px away, as wide as it and lined up with its start; 312px tall.
    await expect(Math.round(box.top - frame.bottom)).toBe(6);
    await expect(Math.round(box.left)).toBe(Math.round(frame.left));
    await expect(Math.round(box.width)).toBe(200);
    await expect(Math.round(box.height)).toBe(312);
    await expect(getComputedStyle(list).paddingTop).toBe('4px');
    // Opened with 08:30 in the middle.
    await expect(Math.round(list.scrollTop)).toBe(14);
    const rows = list.querySelectorAll<HTMLElement>('[role="option"]');
    await expect(rows).toHaveLength(33);
    await expect(Math.round(rows[0]!.getBoundingClientRect().height)).toBe(30);
    // The check mark is on 08:30, the keyboard on 09:00, and the input names it.
    const checked = list.querySelectorAll('[aria-selected="true"]');
    await expect(checked).toHaveLength(1);
    await expect(checked[0]).toBe(rowIn(list, '08:30'));
    await expect(rowIn(list, '08:30').querySelector('.flg-menu-item-icon svg')).not.toBeNull();
    await expect(list.querySelectorAll('[data-highlighted]')).toHaveLength(1);
    await expect(rowIn(list, '09:00')).toHaveAttribute('data-highlighted');
    await expect(input).toHaveAttribute('aria-activedescendant', rowIn(list, '09:00').id);
    await endsInsideTheStage(canvasElement, list);
    // The look is of the list, not of a focus ring; the pointer is on 10:00.
    input.blur();
    rowIn(list, '10:00').setAttribute('data-visual-hover', '');
  },
};

/** T1 (d): the same in en-US, opened by Alt+ArrowDown, so with no keyboard row. */
export const TimeListOpenEnUS: Story = {
  render: (args) => (
    <div style={room}>
      <Field label="Giờ vào ca" style={{ width: 200 }}>
        <TimePicker
          {...args}
          locale="en-US"
          labels={VI}
          min="06:00"
          max="22:00"
          defaultValue="08:30"
        />
      </Field>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const input = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Giờ vào ca' });
    input.focus();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    const list = listIn(canvasElement);
    await settled(list);
    await expect(n(input.value)).toBe('8:30 AM');
    await expect(list.querySelectorAll('[data-highlighted]')).toHaveLength(0);
    await expect(input).not.toHaveAttribute('aria-activedescendant');
    const checked = list.querySelectorAll('[aria-selected="true"]');
    await expect(checked).toHaveLength(1);
    await expect(checked[0]).toBe(rowIn(list, '08:30'));
    await expect(n(checked[0]!.getAttribute('aria-label')!)).toBe('8:30 AM');
    await expect(Math.round(list.scrollTop)).toBe(14);
    // The hour and minutes end at the same place in every row, in a block at least 31px wide, and the
    // period is 13px after it: the 5px of its margin and the 8px gap of the row.
    const part = (slot: string, name: string) =>
      rowIn(list, slot)
        .querySelector<HTMLElement>(`.flg-time-option-${name}`)!
        .getBoundingClientRect();
    near(part('08:30', 'clock').right, part('10:00', 'clock').right, 0.5, 'the clocks line up');
    await expect(part('08:30', 'clock').width).toBeGreaterThanOrEqual(31);
    near(
      part('08:30', 'period').left - part('08:30', 'clock').right,
      13,
      0.5,
      'the period is 13px after the clock',
    );
    await endsInsideTheStage(canvasElement, list);
    input.blur();
  },
};

/** Not in the mockup: a value off the step, and times that are locked. */
export const TimeListUnavailable: Story = {
  render: (args) => (
    <div style={room}>
      <Field label="Giờ vào ca" style={{ width: 200 }}>
        <TimePicker
          {...args}
          locale="vi-VN"
          labels={VI}
          min="06:00"
          max="22:00"
          defaultValue="08:31"
          isTimeUnavailable={(time) => time === '07:00' || time === '07:30'}
        />
      </Field>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const input = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Giờ vào ca' });
    input.focus();
    await user.keyboard('{ArrowDown}');
    const list = listIn(canvasElement);
    await settled(list);
    // 08:31 is no row, so no row has the check mark and the keyboard is on the nearest one.
    await expect(list.querySelectorAll('[aria-selected="true"]')).toHaveLength(0);
    await expect(rowIn(list, '08:30')).toHaveAttribute('data-highlighted');
    await expect(input).toHaveAttribute('aria-activedescendant', rowIn(list, '08:30').id);
    for (const slot of ['07:00', '07:30']) {
      const locked = rowIn(list, slot);
      await expect(locked).toHaveAttribute('aria-disabled', 'true');
      await expect(getComputedStyle(locked).opacity).toBe('0.45');
      await expect(getComputedStyle(locked).textDecorationLine).toBe('line-through');
    }
    await expect(rowIn(list, '08:00')).not.toHaveAttribute('aria-disabled');
    await expect(Math.round(list.scrollTop)).toBe(14);
    await endsInsideTheStage(canvasElement, list);
    input.blur();
  },
};

/** The keys of the table of the spec, with the real scroll code: ↓ ↑, Home, End, Enter, Alt+↑, Esc, Tab. */
export const Keys: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <TimePicker
        {...args}
        aria-label="Start"
        locale="en-US"
        min="06:00"
        max="22:00"
        defaultValue="08:30"
      />
      <button type="button">Next</button>
      <TimePicker
        aria-label="Locked start"
        locale="vi-VN"
        min="06:00"
        max="22:00"
        defaultValue="08:30"
        isTimeUnavailable={(time) => time === '07:00' || time === '07:30'}
      />
    </div>
  ),
  play: async ({ canvas, canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const input = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Start' });
    const list = listIn(canvasElement);
    const keyboardRow = () => list.querySelector('[data-highlighted]');
    const rowOfInput = () => input.getAttribute('aria-activedescendant');
    await real.click(input);
    await expect(isShown(canvasElement)).toBe(false);
    // ↓ opens on the row of the value; the arrows move one row and stop at the ends.
    await real.keyboard('{ArrowDown}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await expect(rowOfInput()).toBe(rowIn(list, '08:30').id);
    await expect(keyboardRow()).toBe(rowIn(list, '08:30'));
    await real.keyboard('{ArrowDown}');
    await expect(rowOfInput()).toBe(rowIn(list, '09:00').id);
    await real.keyboard('{ArrowUp}{ArrowUp}');
    await expect(rowOfInput()).toBe(rowIn(list, '08:00').id);
    // End shows the last row, 10:00 PM, whole, inside the list; Home goes back to the top.
    await real.keyboard('{End}');
    await expect(rowOfInput()).toBe(rowIn(list, '22:00').id);
    await expect(n(rowIn(list, '22:00').getAttribute('aria-label')!)).toBe('10:00 PM');
    await waitFor(() =>
      expect(rowIn(list, '22:00').getBoundingClientRect().bottom).toBeLessThanOrEqual(
        list.getBoundingClientRect().bottom,
      ),
    );
    await expect(list.scrollTop).toBeGreaterThan(0);
    await real.keyboard('{ArrowDown}');
    await expect(rowOfInput()).toBe(rowIn(list, '22:00').id);
    await real.keyboard('{Home}');
    await expect(rowOfInput()).toBe(rowIn(list, '06:00').id);
    await waitFor(() => expect(list.scrollTop).toBe(0));
    await real.keyboard('{ArrowUp}');
    await expect(rowOfInput()).toBe(rowIn(list, '06:00').id);
    // The day period of the keyboard row is the colour of its icon column, as a menu shortcut is.
    const current = rowIn(list, '06:00');
    await expect(getComputedStyle(current.querySelector('.flg-time-option-period')!).color).toBe(
      getComputedStyle(current.querySelector('.flg-menu-item-icon')!).color,
    );
    // Enter chooses the keyboard row, closes the list and leaves the focus in the input.
    await real.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenLastCalledWith('06:30');
    await expect(input).toHaveValue('6:30 AM');
    await expect(hiddenIn(canvasElement)).toHaveValue('06:30');
    await expect(input).toHaveFocus();
    await expect(input).toHaveAttribute('aria-expanded', 'false');

    // Typing takes the keyboard row away, and Enter reads the text instead of choosing a row.
    await real.keyboard('{ArrowDown}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    await expect(rowOfInput()).toBe(rowIn(list, '06:30').id);
    await real.clear(input);
    await real.keyboard('1:15 pm');
    await expect(input).not.toHaveAttribute('aria-activedescendant');
    await expect(keyboardRow()).toBeNull();
    await real.keyboard('{Enter}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(args.onValueChange).toHaveBeenLastCalledWith('13:15');
    await expect(n(input.value)).toBe('1:15 PM');

    // Alt+↓ opens with no keyboard row; Alt+↑ closes and keeps the text.
    await real.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    await expect(input).not.toHaveAttribute('aria-activedescendant');
    await real.keyboard('{Alt>}{ArrowUp}{/Alt}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(n(input.value)).toBe('1:15 PM');

    // The real Esc closes the list, keeps the text and leaves the focus in the input.
    await real.keyboard('{ArrowDown}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    await real.keyboard('x');
    await real.keyboard('{Escape}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(n(input.value)).toBe('1:15 PMx');
    await waitFor(() => expect(input).toHaveFocus());
    await real.clear(input);
    await real.keyboard('2:00 pm');

    // Tab closes the list and goes on to the next control; the text is read as on leaving.
    await real.keyboard('{ArrowDown}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    await real.tab();
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Next' })).toHaveFocus());
    await expect(args.onValueChange).toHaveBeenLastCalledWith('14:00');
    await expect(n(input.value)).toBe('2:00 PM');

    // A locked time can hold the keyboard row: the wash shows in full, the text stays muted and struck.
    const lockedInput = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Locked start' });
    const lockedList = canvasElement.querySelector<HTMLElement>(
      `#${CSS.escape(lockedInput.getAttribute('aria-controls')!)}`,
    )!;
    lockedInput.focus();
    await waitFor(() => expect(lockedInput).toHaveFocus());
    await real.keyboard('{ArrowDown}');
    await waitFor(() => expect(lockedList.matches(':popover-open')).toBe(true));
    await settled(lockedList);
    await expect(lockedInput).toHaveAttribute(
      'aria-activedescendant',
      rowIn(lockedList, '08:30').id,
    );
    await real.keyboard('{ArrowUp}{ArrowUp}');
    const lockedRow = rowIn(lockedList, '07:30');
    await waitFor(() => expect(lockedRow).toHaveAttribute('data-highlighted'));
    await expect(lockedRow).toHaveAttribute('aria-disabled', 'true');
    const lockedStyle = getComputedStyle(lockedRow);
    await expect(lockedStyle.opacity).toBe('1');
    // The wash is a gradient in the light theme and a flat colour in the dark one.
    await expect(
      lockedStyle.backgroundImage !== 'none' || lockedStyle.backgroundColor !== 'rgba(0, 0, 0, 0)',
    ).toBe(true);
    await expect(lockedStyle.textDecorationLine).toContain('line-through');
    await real.keyboard('{Escape}');
    await waitFor(() => expect(lockedList.matches(':popover-open')).toBe(false));
  },
};

/** The text of each locale, read when the TimePicker is left. */
export const Typing: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={column}>
      <TimePicker aria-label="vi 1" locale="vi-VN" />
      <TimePicker aria-label="vi 2" locale="vi-VN" />
      <TimePicker aria-label="vi 3" locale="vi-VN" />
      <TimePicker aria-label="en 1" locale="en-US" />
      <TimePicker aria-label="en 2" locale="en-US" />
      <TimePicker aria-label="fr" locale="fr-CA" />
      <TimePicker aria-label="ja" locale="ja-JP" />
      <button type="button">Next</button>
    </div>
  ),
  play: async ({ canvas }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const hiddenOf = (input: HTMLElement) =>
      hiddenIn(input.closest<HTMLElement>('.flg-time-picker')!);
    // The text that comes back is the one of the locale; the ICU of the engine writes it, so this is
    // the line that the three engines have to agree on (spec §10).
    const cases: Array<[string, string, string, string]> = [
      ['vi 1', '1430', '14:30', '14:30'],
      ['vi 2', '14h30', '14:30', '14:30'],
      ['vi 3', '9', '09:00', '09:00'],
      ['en 1', '2:30 pm', '2:30 PM', '14:30'],
      ['fr', '14 h 30', '14 h 30', '14:30'],
      ['ja', '午後2:30', '14:30', '14:30'],
    ];
    for (const [name, typed, shown, stored] of cases) {
      const input = canvas.getByRole<HTMLInputElement>('combobox', { name });
      await user.click(input);
      await user.keyboard(typed);
      await user.tab();
      await waitFor(() => expect(n(input.value), name).toBe(shown));
      await expect(hiddenOf(input), name).toHaveValue(stored);
      await expect(input, name).not.toHaveAttribute('aria-invalid');
    }
    // A time pasted with the narrow no-break space that Intl writes: one insertion of the whole text,
    // which is what a paste is to the input (a keyboard cannot type the space).
    const pasted = canvas.getByRole<HTMLInputElement>('combobox', { name: 'en 2' });
    await user.click(pasted);
    pasteInto(pasted, '2:30' + String.fromCharCode(0x202f) + 'PM');
    await user.click(canvas.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(n(pasted.value)).toBe('2:30 PM'));
    await expect(hiddenOf(pasted)).toHaveValue('14:30');
    await expect(pasted).not.toHaveAttribute('aria-invalid');
  },
};

/** The pointer: a hover tints a row and moves nothing, a press chooses, the button opens and closes. */
export const Pointer: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={room}>
      <TimePicker {...args} aria-label="Start" min="06:00" max="22:00" defaultValue="08:30" />
    </div>
  ),
  play: async ({ canvas, canvasElement, args }) => {
    const real = await realUserEvent();
    if (!real) return;
    const input = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Start' });
    const button = canvas.getByRole('button', { name: 'Choose time' });
    const list = listIn(canvasElement);
    await real.click(input);
    await real.keyboard('{ArrowDown}');
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    await expect(rowIn(list, '08:30')).toHaveAttribute('data-highlighted');
    // A hover keeps the keyboard row where it is and gives the hovered one a background.
    await real.hover(rowIn(list, '10:00'));
    await waitFor(() =>
      expect(getComputedStyle(rowIn(list, '10:00')).backgroundColor).not.toMatch(
        /^(rgba\(0, 0, 0, 0\)|transparent)$/,
      ),
    );
    await expect(list.querySelectorAll('[data-highlighted]')).toHaveLength(1);
    await expect(rowIn(list, '08:30')).toHaveAttribute('data-highlighted');
    await expect(rowIn(list, '10:00')).not.toHaveAttribute('data-highlighted');
    await expect(input).toHaveAttribute('aria-activedescendant', rowIn(list, '08:30').id);
    // A press on a row chooses it, closes the list and leaves the focus in the input.
    await real.click(rowIn(list, '10:00'));
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenLastCalledWith('10:00');
    await expect(input).toHaveValue('10:00 AM');
    await waitFor(() => expect(input).toHaveFocus());
    // The button opens the list, and a second press closes it.
    await real.click(button);
    await waitFor(() => expect(isShown(canvasElement)).toBe(true));
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await real.click(button);
    await waitFor(() => expect(isShown(canvasElement)).toBe(false));
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(input).toHaveFocus());
  },
};

/** FormData through the hidden input, a real Enter that submits, and reset. */
export const InAForm: Story = {
  tags: ['no-visual'],
  render: () => (
    <form
      aria-label="Shift"
      style={column}
      onSubmit={(event) => {
        // The page of the story does not navigate; the data is read here.
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        event.currentTarget.dataset.sent = JSON.stringify([data.get('start'), data.get('end')]);
      }}
    >
      <TimePicker aria-label="Start" name="start" defaultValue="08:00" />
      <TimePicker aria-label="End" name="end" precision="second" defaultValue="17:00:00" />
      <button type="submit">Save</button>
    </form>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const form = canvasElement.querySelector('form')!;
    const start = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Start' });
    const end = canvas.getByRole<HTMLInputElement>('combobox', { name: 'End' });
    const data = () => {
      const all = new FormData(form);
      return [all.get('start'), all.get('end')];
    };
    await expect(data()).toEqual(['08:00', '17:00:00']);
    await expect(n(end.value)).toBe('5:00:00 PM');
    // Enter reads the text and the form submits that time, not the one from before the keystroke.
    await user.click(start);
    await user.clear(start);
    await user.keyboard('1430{Enter}');
    await waitFor(() => expect(form.dataset.sent).toBeDefined());
    await expect(JSON.parse(form.dataset.sent!)).toEqual(['14:30', '17:00:00']);
    await expect(n(start.value)).toBe('2:30 PM');
    // Reset goes back to the defaults and says nothing.
    form.reset();
    await waitFor(() => expect(start).toHaveValue('8:00 AM'));
    await expect(end).toHaveValue('5:00:00 PM');
    await expect(data()).toEqual(['08:00', '17:00:00']);
    await expect(canvasElement.querySelector('.flg-field-error')).toBeNull();
    await expect(start).not.toHaveAttribute('aria-invalid');
    await expect(end).not.toHaveAttribute('aria-invalid');
    // Enter with Ctrl held is Enter too: Firefox submits a form on it, Chromium and WebKit do not.
    // With the list open nothing is sent; closed, a browser that submits sends the time just read.
    delete form.dataset.sent;
    await user.click(start);
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() => expect(start).toHaveAttribute('aria-expanded', 'true'));
    await user.clear(start);
    await user.keyboard('0915{Control>}{Enter}{/Control}');
    await waitFor(() => expect(start).toHaveAttribute('aria-expanded', 'false'));
    await expect(form.dataset.sent).toBeUndefined();
    await expect(data()).toEqual(['09:15', '17:00:00']);
    await user.clear(start);
    await user.keyboard('1000{Control>}{Enter}{/Control}');
    await expect(data()).toEqual(['10:00', '17:00:00']);
    if (form.dataset.sent !== undefined) {
      await expect(JSON.parse(form.dataset.sent)).toEqual(['10:00', '17:00:00']);
    }
  },
};

/** In a Field: the label names the combobox, the description describes it, the error is the Field's. */
export const InAField: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={column}>
      <Field label="Giờ vào ca" description="Nhập theo dạng hh:mm.">
        <TimePicker locale="vi-VN" labels={VI} />
      </Field>
      <button type="button">Next</button>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const input = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Giờ vào ca' });
    const description = canvasElement.querySelector('.flg-field-description')!;
    await expect(description).toHaveTextContent('Nhập theo dạng hh:mm.');
    await expect(input.getAttribute('aria-describedby')!.split(' ')).toContain(description.id);
    await user.click(input);
    await user.keyboard('abc');
    await user.tab();
    await waitFor(() =>
      expect(canvasElement.querySelector('.flg-field-error')).toHaveTextContent('Giờ không hợp lệ'),
    );
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveValue('abc');
    const error = canvasElement.querySelector('.flg-field-error')!;
    await expect(input.getAttribute('aria-describedby')!.split(' ')).toContain(error.id);
    await expect(input.closest('.flg-field')).toHaveAttribute('data-invalid');
  },
};

/** Read-only: the arrows, Alt+↓ and the button open nothing, and the button says it is off. */
export const ReadOnly: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={column}>
      <TimePicker {...args} aria-label="Start" readOnly defaultValue="08:30" />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const user = (await realUserEvent()) ?? userEvent;
    const input = canvas.getByRole<HTMLInputElement>('combobox', { name: 'Start' });
    const button = canvas.getByRole('button', { name: 'Choose time' });
    await expect(input).toHaveAttribute('readonly');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    // Playwright waits for an element that is `aria-disabled` to be enabled, so this press is
    // synthetic, which is all the TimePicker sees of it.
    await userEvent.click(button);
    await user.click(input);
    await user.keyboard('{ArrowDown}{ArrowUp}{Alt>}{ArrowDown}{/Alt}');
    await delay(50);
    await expect(isShown(canvasElement)).toBe(false);
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(input).toHaveValue('8:30 AM');
  },
};

/** In a modal Dialog: the first Esc closes only the list, the second closes the Dialog. */
export const InADialog: Story = {
  tags: ['no-visual'],
  render: () => (
    <Dialog>
      <DialogTrigger variant="secondary">Edit the shift</DialogTrigger>
      <DialogContent size="sm">
        <DialogTitle>Edit the shift</DialogTitle>
        <Field label="Start">
          <TimePicker defaultValue="08:30" />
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
    await real.click(canvas.getByRole('button', { name: 'Edit the shift' }));
    const dialog = canvasElement.querySelector('dialog')!;
    await expect(dialog.open).toBe(true);
    const input = within(dialog).getByRole<HTMLInputElement>('combobox', { name: 'Start' });
    await real.click(input);
    await real.keyboard('{ArrowDown}');
    await waitFor(() => expect(isShown(dialog)).toBe(true));
    // The first Esc closes the topmost layer, the list: the Dialog stays, the focus is the input's.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(isShown(dialog)).toBe(false));
    await delay(50);
    await expect(dialog.open).toBe(true);
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveValue('8:30 AM');
    // The second has no list left to close, so it closes the Dialog.
    await real.keyboard('{Escape}');
    await waitFor(() => expect(dialog.open).toBe(false));
  },
};
