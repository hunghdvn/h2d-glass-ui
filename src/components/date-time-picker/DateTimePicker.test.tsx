import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Profiler, createRef } from 'react';
import type { ComponentProps } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';
import { forgetMachineTimeZone } from '../../internal/use-time-zone';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { machineTimeZone } from '../../internal/zone';
import { Field } from '../field/Field';
import { DateTimePicker } from './DateTimePicker';
import { instantText } from './date-time';

// jsdom has no Popover API. This stand-in is enough for the popup to render, as for a DatePicker.
const original = {
  showPopover: HTMLElement.prototype.showPopover,
  hidePopover: HTMLElement.prototype.hidePopover,
};
beforeAll(() => {
  HTMLElement.prototype.showPopover = () => {};
  HTMLElement.prototype.hidePopover = () => {};
  // jsdom does not lay out, so it has no scrollIntoView either.
  Element.prototype.scrollIntoView = () => {};
});
afterAll(() => {
  Object.assign(HTMLElement.prototype, original);
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const input = () => screen.getByRole<HTMLInputElement>('textbox');
const button = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Choose date and time' });
const hidden = () => document.querySelector<HTMLInputElement>('input[type="hidden"]')!;
const root = () => document.querySelector<HTMLElement>('.flg-date-picker')!;
const popup = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
// jsdom has no Popover API, and takes the popup for hidden: what is in it is found anyway.
const list = () => screen.getByRole<HTMLElement>('listbox', { hidden: true });
const row = (time: string) => document.querySelector<HTMLElement>(`[data-time="${time}"]`);
const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[data-time]'));
const checkedTimes = () =>
  rows()
    .filter((r) => r.getAttribute('aria-selected') === 'true')
    .map((r) => r.dataset.time);
const active = () => document.querySelector<HTMLElement>('[data-highlighted]');
const day = (iso: string) => document.querySelector<HTMLElement>(`button[data-date="${iso}"]`)!;
const title = () => document.querySelector('.flg-calendar-title')!.textContent;
const message = () => document.querySelector('.flg-field-error')?.textContent ?? null;
const isOpen = () => button().getAttribute('aria-expanded') === 'true';
const type = (text: string) => fireEvent.change(input(), { target: { value: text } });
const key = (name: string, init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(input(), { key: name, ...init });
const listKey = (name: string, init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(list(), { key: name, ...init });
const focusList = () => act(() => list().focus());
// The input has the focus before it is left, as in a browser; a blur of an input without it does nothing.
const leave = () =>
  act(() => {
    input().focus();
    input().blur();
  });
const aTaskLater = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
/** The text with its no-break spaces written as spaces, which is how ICU writes "2:30 PM". */
const n = (text: string | null | undefined) =>
  (text ?? '').replace(new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'gu'), ' ');

/** A DateTimePicker in Hanoi time on a fixed "today", so no test depends on the machine or the day. */
function DTP(props: Partial<ComponentProps<typeof DateTimePicker>>) {
  return (
    <DateTimePicker
      aria-label="Meeting"
      locale="vi-VN"
      timeZone="Asia/Ho_Chi_Minh"
      today="2026-11-14"
      {...props}
    />
  );
}

describe('DateTimePicker', () => {
  beforeEach(() => {
    resetDevWarnings();
    // jsdom's document has no focus once the input is blurred, which would read as a window switch.
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    cleanup();
  });

  describe('markup', () => {
    it('renders the text with a timeZone on the server, and none without, with the hidden value either way', () => {
      const html = renderToString(<DTP name="at" defaultValue="2026-11-14T07:30:00.000Z" />);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      expect(doc.querySelector<HTMLInputElement>('input[type="text"]')?.value).toBe(
        '14/11/2026 14:30',
      );
      expect(doc.querySelector<HTMLInputElement>('input[type="hidden"]')?.value).toBe(
        '2026-11-14T07:30:00.000Z',
      );
      expect(doc.querySelector('.flg-calendar')).toBeNull();
      const bare = new DOMParser().parseFromString(
        renderToString(
          <DateTimePicker
            aria-label="Meeting"
            locale="vi-VN"
            name="at"
            defaultValue="2026-11-14T07:30:00.000Z"
          />,
        ),
        'text/html',
      );
      const text = bare.querySelector<HTMLInputElement>('input[type="text"]')!;
      expect(text.value).toBe('');
      expect(text.getAttribute('placeholder')).toBe('dd/mm/yyyy hh:mm');
      expect(bare.querySelector<HTMLInputElement>('input[type="hidden"]')?.value).toBe(
        '2026-11-14T07:30:00.000Z',
      );
    });

    it('is a frame with a text input and a calendar button in the Tab order', () => {
      const { rerender } = render(<DTP name="at" />);
      expect(root()).toHaveClass('flg-date-picker', 'flg-date-time-picker');
      expect(root()).toHaveAttribute('data-size', 'md');
      expect(input()).toHaveAttribute('type', 'text');
      expect(input()).not.toHaveAttribute('role');
      expect(input()).toHaveAttribute('autocomplete', 'off');
      expect(input()).toHaveAttribute('placeholder', 'dd/mm/yyyy hh:mm');
      expect(button()).not.toHaveAttribute('tabindex');
      expect(button()).toHaveAttribute('aria-haspopup', 'dialog');
      expect(button()).toHaveAttribute('aria-expanded', 'false');
      expect(button()).toHaveAttribute('aria-controls', popup().id);
      expect(button().querySelector('rect')).not.toBeNull();
      expect(popup()).toHaveAttribute('popover', 'auto');
      expect(popup()).toHaveAttribute('role', 'dialog');
      expect(popup()).toHaveAttribute('aria-label', 'Choose date and time');
      expect(popup().className).toBe(
        'flg-surface flg-date-picker-popup flg-date-time-picker-popup',
      );
      expect(popup().childElementCount).toBe(0);
      rerender(<DTP locale="en-US" />);
      expect(n(input().getAttribute('placeholder'))).toBe('mm/dd/yyyy hh:mm AM');
    });

    it('takes every word from labels', () => {
      const labels = {
        openPicker: 'Chọn ngày giờ',
        dialog: 'Ngày giờ hẹn',
        time: 'Giờ',
        invalidDate: 'Ngày không hợp lệ',
        unavailableDate: 'Ngày này không chọn được',
        previousMonth: 'Tháng trước',
        nextMonth: 'Tháng sau',
      };
      render(<DTP labels={labels} min="2026-11-10T00:00:00Z" />);
      const open = screen.getByRole('button', { name: 'Chọn ngày giờ' });
      expect(popup()).toHaveAttribute('aria-label', 'Ngày giờ hẹn');
      type('31/11/2026 14:30');
      leave();
      expect(message()).toBe('Ngày không hợp lệ');
      type('09/11/2026 14:30');
      leave();
      expect(message()).toBe('Ngày này không chọn được');
      fireEvent.click(open);
      expect(popup().querySelector('.flg-time-column-title')).toHaveTextContent('Giờ');
      expect(list()).toHaveAccessibleName('Giờ');
      expect(
        within(popup()).getByRole('button', { name: 'Tháng trước', hidden: true }),
      ).toBeInTheDocument();
      expect(
        within(popup()).getByRole('button', { name: 'Tháng sau', hidden: true }),
      ).toBeInTheDocument();
    });

    it('sends ref, id, required, aria-* and HTML props to the input; className and style to the root', () => {
      const ref = createRef<HTMLInputElement>();
      render(
        <DateTimePicker
          aria-label="Meeting"
          ref={ref}
          id="meeting-at"
          required
          aria-describedby="hint"
          data-probe="x"
          className="mine"
          style={{ width: 250 }}
        />,
      );
      expect(ref.current).toBe(input());
      expect(input()).toHaveAttribute('id', 'meeting-at');
      expect(input()).toBeRequired();
      expect(input()).toHaveAttribute('aria-describedby', 'hint');
      expect(input()).toHaveAttribute('data-probe', 'x');
      expect(root()).toHaveClass('flg-date-time-picker', 'mine');
      expect(root().style.width).toBe('250px');
      expect(root()).not.toHaveAttribute('data-probe');
      expect(input()).not.toHaveClass('mine');
    });
  });

  describe('the popup', () => {
    it('opens on the month of the value, the focus on its day, with the time column beside the calendar', () => {
      render(<DTP defaultValue="2026-11-17T07:30:00.000Z" />);
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      expect(title()).toBe('tháng 11 năm 2026');
      expect(document.activeElement).toBe(day('2026-11-17'));
      const [calendar, divider, column, ...more] = Array.from(popup().children);
      expect(more).toHaveLength(0);
      expect(calendar).toHaveClass('flg-calendar');
      expect(divider).toHaveClass('flg-divider');
      expect(divider).toHaveAttribute('data-orientation', 'vertical');
      expect(divider).toHaveAttribute('aria-hidden', 'true');
      expect(column!.className).toBe('flg-time-column');
      const heading = column!.firstElementChild!;
      expect(heading.className).toBe('flg-time-column-title');
      expect(heading.textContent).toBe('Time');
      expect(heading.nextElementSibling).toBe(list());
      expect(list()).toHaveAttribute('aria-labelledby', heading.id);
      expect(list().className).toBe('flg-time-list');
      expect(list()).toHaveAttribute('tabindex', '0');
      expect(list()).not.toHaveAttribute('popover');
      expect(rows()).toHaveLength(48);
      expect(checkedTimes()).toEqual(['14:30']);
      expect(active()).toBeNull();
      expect(list()).not.toHaveAttribute('aria-activedescendant');
    });

    it("opens on today's month without a value and lists today's times", () => {
      // `min` falls on today, so the first time listed shows whose times these are.
      render(<DTP min="2026-11-14T03:00:00Z" />);
      key('ArrowDown', { altKey: true, ctrlKey: true });
      expect(isOpen()).toBe(false);
      expect(key('ArrowDown', { altKey: true })).toBe(false);
      expect(isOpen()).toBe(true);
      expect(title()).toBe('tháng 11 năm 2026');
      expect(document.activeElement).toBe(day('2026-11-14'));
      expect(rows()[0]?.dataset.time).toBe('10:00');
      expect(rows()).toHaveLength(28);
      expect(checkedTimes()).toEqual([]);
    });

    it('keeps the time and the popup open when a day is pressed, and sends the focus to the time column', () => {
      const onValueChange = vi.fn();
      render(
        <DTP name="at" defaultValue="2026-11-17T07:30:00.000Z" onValueChange={onValueChange} />,
      );
      fireEvent.click(button());
      fireEvent.click(day('2026-11-20'));
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith('2026-11-20T07:30:00.000Z');
      expect(input()).toHaveValue('20/11/2026 14:30');
      expect(hidden()).toHaveValue('2026-11-20T07:30:00.000Z');
      expect(button()).toHaveAttribute('aria-expanded', 'true');
      expect(day('2026-11-20').closest('td')).toHaveAttribute('aria-selected', 'true');
      expect(document.activeElement).toBe(list());
      expect(active()).toBe(row('14:30'));
      expect(list()).toHaveAttribute('aria-activedescendant', row('14:30')!.id);
    });

    it('sets 00:00 when a day is pressed without a value', () => {
      const onValueChange = vi.fn();
      render(<DTP onValueChange={onValueChange} />);
      fireEvent.click(button());
      fireEvent.click(day('2026-11-20'));
      expect(onValueChange).toHaveBeenCalledWith('2026-11-19T17:00:00.000Z');
      expect(input()).toHaveValue('20/11/2026 00:00');
      expect(active()).toBe(row('00:00'));
    });

    it('moves a pressed day into min and max', () => {
      const onValueChange = vi.fn();
      render(
        <DTP
          min="2026-11-20T02:00:30Z"
          defaultValue="2026-11-17T01:00:00.000Z"
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(button());
      fireEvent.click(day('2026-11-20'));
      // 08:00 on the 20th is before `min`: the time moves to the first whole minute after it.
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-20T02:01:00.000Z');
      expect(input()).toHaveValue('20/11/2026 09:01');
      // No row is 09:01: the keyboard row is the nearest one listed, 09:30 (09:00 is before `min`).
      expect(rows()[0]?.dataset.time).toBe('09:30');
      expect(active()).toBe(row('09:30'));
      cleanup();
      render(
        <DTP
          max="2026-11-25T09:59:30Z"
          defaultValue="2026-11-17T10:00:00.000Z"
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(button());
      fireEvent.click(day('2026-11-25'));
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-25T09:59:00.000Z');
      expect(input()).toHaveValue('25/11/2026 16:59');
    });

    it('keeps the value when its own day is pressed, and sends the focus to the column', () => {
      const onValueChange = vi.fn();
      // 06:30 in UTC is 01:30 in New York for the second time on 1 November, in EST: `instantOf`
      // would give the first.
      render(
        <DTP
          name="at"
          timeZone="America/New_York"
          defaultValue="2026-11-01T06:30:00.000Z"
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(button());
      fireEvent.click(day('2026-11-01'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('2026-11-01T06:30:00.000Z');
      expect(input()).toHaveValue('01/11/2026 01:30');
      expect(isOpen()).toBe(true);
      expect(document.activeElement).toBe(list());
      expect(active()).toBe(row('01:30'));
      cleanup();
      // A value before `min` on the day of `min` is kept as it is given; its time, 08:00, is not
      // listed, and the keyboard row is the nearest one, the first.
      render(
        <DTP
          name="at"
          min="2026-11-17T03:00:00Z"
          value="2026-11-17T01:00:00.000Z"
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(button());
      fireEvent.click(day('2026-11-17'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('2026-11-17T01:00:00.000Z');
      expect(document.activeElement).toBe(list());
      expect(active()).toBe(row('10:00'));
      cleanup();
      // Seconds the minute precision does not show stay too.
      render(
        <DTP name="at" defaultValue="2026-11-17T07:30:15.000Z" onValueChange={onValueChange} />,
      );
      fireEvent.click(button());
      fireEvent.click(day('2026-11-17'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('2026-11-17T07:30:15.000Z');
      expect(active()).toBe(row('14:30'));
    });

    it('ignores a pressed day when min moves its time past midnight, onto a day not pressed', () => {
      const onValueChange = vi.fn();
      const late = {
        name: 'at',
        today: '2026-11-20',
        isDateUnavailable: (date: string) => date === '2026-11-21',
        onValueChange,
      };
      // `min` is 23:59:30 on the 20th in Hanoi. Without a value a pressed day starts at 00:00, which
      // `min` moves to 23:59:30, rounded up to a whole minute: 00:00 on the 21st, a locked day.
      render(<DTP {...late} min="2026-11-20T16:59:30.000Z" />);
      fireEvent.click(button());
      expect(document.activeElement).toBe(day('2026-11-20'));
      fireEvent.click(day('2026-11-20'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('');
      expect(input()).toHaveValue('');
      expect(isOpen()).toBe(true);
      expect(document.activeElement).toBe(day('2026-11-20'));
      cleanup();
      // A minute earlier, the whole minute after `min` is still on the 20th.
      render(<DTP {...late} min="2026-11-20T16:58:30.000Z" />);
      fireEvent.click(button());
      fireEvent.click(day('2026-11-20'));
      expect(onValueChange).toHaveBeenCalledWith('2026-11-20T16:59:00.000Z');
      expect(input()).toHaveValue('20/11/2026 23:59');
      expect(hidden()).toHaveValue('2026-11-20T16:59:00.000Z');
    });

    it('chooses a time on a press, on the chosen day, and closes with the focus in the input', () => {
      const onValueChange = vi.fn();
      render(<DTP defaultValue="2026-11-17T07:30:00.000Z" onValueChange={onValueChange} />);
      fireEvent.click(button());
      fireEvent.click(row('16:00')!);
      expect(onValueChange).toHaveBeenCalledWith('2026-11-17T09:00:00.000Z');
      expect(input()).toHaveValue('17/11/2026 16:00');
      expect(isOpen()).toBe(false);
      expect(popup().querySelector('.flg-calendar')).toBeNull();
      expect(document.activeElement).toBe(input());
      cleanup();
      // Without a value the time goes on today.
      render(<DTP onValueChange={onValueChange} />);
      fireEvent.click(button());
      fireEvent.click(row('16:00')!);
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-14T09:00:00.000Z');
      expect(input()).toHaveValue('14/11/2026 16:00');
    });

    it('drops the times outside min and max, and every time of a day isDateUnavailable locks', () => {
      render(
        <DTP
          defaultOpen
          min="2026-11-17T03:00:00Z"
          max="2026-11-17T12:00:00Z"
          defaultValue="2026-11-17T07:30:00.000Z"
        />,
      );
      expect(rows()[0]?.dataset.time).toBe('10:00');
      expect(rows().at(-1)?.dataset.time).toBe('19:00');
      expect(rows().filter((r) => r.hasAttribute('aria-disabled'))).toHaveLength(0);
      cleanup();
      render(<DTP defaultOpen isDateUnavailable={(date) => date === '2026-11-14'} />);
      expect(list()).toBeInTheDocument();
      expect(rows()).toHaveLength(0);
    });
  });

  describe('keys in the time column', () => {
    it("puts the keyboard row on the value's time when the column takes the focus, the nearest off the step, the first without a value, and none once it leaves", () => {
      render(<DTP defaultValue="2026-11-17T07:30:00.000Z" />);
      fireEvent.click(button());
      expect(active()).toBeNull();
      focusList();
      expect(active()).toBe(row('14:30'));
      expect(list()).toHaveAttribute('aria-activedescendant', row('14:30')!.id);
      act(() => list().blur());
      expect(active()).toBeNull();
      expect(list()).not.toHaveAttribute('aria-activedescendant');
      cleanup();
      render(<DTP defaultValue="2026-11-17T07:40:00.000Z" />);
      fireEvent.click(button());
      expect(checkedTimes()).toEqual([]);
      focusList();
      expect(active()).toBe(row('14:30'));
      cleanup();
      render(<DTP />);
      fireEvent.click(button());
      focusList();
      expect(active()).toBe(row('00:00'));
    });

    it('moves the keyboard row with the arrows, Home and End, and stops at both ends', () => {
      render(<DTP defaultValue="2026-11-17T07:30:00.000Z" />);
      fireEvent.click(button());
      focusList();
      const at = (time: string) => {
        expect(active()).toBe(row(time));
        expect(list()).toHaveAttribute('aria-activedescendant', row(time)!.id);
      };
      expect(listKey('ArrowDown')).toBe(false);
      at('15:00');
      listKey('ArrowUp');
      listKey('ArrowUp');
      at('14:00');
      expect(listKey('End')).toBe(false);
      at('23:30');
      expect(listKey('ArrowDown')).toBe(false);
      at('23:30');
      expect(listKey('Home')).toBe(false);
      at('00:00');
      expect(listKey('ArrowUp')).toBe(false);
      at('00:00');
      // Esc and Tab are the browser's.
      expect(listKey('Escape')).toBe(true);
      expect(listKey('Tab')).toBe(true);
      at('00:00');
    });

    it('chooses the keyboard row with Enter, Ctrl+Enter or Space, and closes', () => {
      const onValueChange = vi.fn();
      render(<DTP defaultValue="2026-11-17T07:30:00.000Z" onValueChange={onValueChange} />);
      fireEvent.click(button());
      focusList();
      listKey('ArrowDown');
      expect(listKey('Enter')).toBe(false);
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-17T08:00:00.000Z');
      expect(isOpen()).toBe(false);
      expect(document.activeElement).toBe(input());
      fireEvent.click(button());
      focusList();
      expect(active()).toBe(row('15:00'));
      listKey('ArrowDown');
      expect(listKey('Enter', { ctrlKey: true })).toBe(false);
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-17T08:30:00.000Z');
      expect(isOpen()).toBe(false);
      fireEvent.click(button());
      focusList();
      listKey('ArrowDown');
      expect(listKey(' ')).toBe(false);
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-17T09:00:00.000Z');
      expect(isOpen()).toBe(false);
      expect(input()).toHaveValue('17/11/2026 16:00');
      expect(document.activeElement).toBe(input());
    });
  });

  describe('typing', () => {
    it('reads a date and a time typed in the locale and writes them back', () => {
      const onValueChange = vi.fn();
      render(<DTP name="at" onValueChange={onValueChange} />);
      type('14/11/2026 1430');
      leave();
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-14T07:30:00.000Z');
      expect(input()).toHaveValue('14/11/2026 14:30');
      expect(hidden()).toHaveValue('2026-11-14T07:30:00.000Z');
      // No time is midnight.
      type('14/11/2026');
      leave();
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-13T17:00:00.000Z');
      expect(input()).toHaveValue('14/11/2026 00:00');
      cleanup();
      render(<DTP locale="en-US" onValueChange={onValueChange} />);
      type('11/14/2026 2:30 pm');
      leave();
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-14T07:30:00.000Z');
      expect(n(input().value)).toBe('11/14/2026 2:30 PM');
    });

    it('writes seconds with precision second', () => {
      const onValueChange = vi.fn();
      render(<DTP name="at" precision="second" onValueChange={onValueChange} />);
      expect(input()).toHaveAttribute('placeholder', 'dd/mm/yyyy hh:mm:ss');
      type('14/11/2026 14:30:15');
      leave();
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-14T07:30:15.000Z');
      expect(input()).toHaveValue('14/11/2026 14:30:15');
      expect(hidden()).toHaveValue('2026-11-14T07:30:15.000Z');
    });

    it('says "Invalid date" and "This date is not available", keeping text and value', () => {
      const onValueChange = vi.fn();
      render(
        <DTP
          name="at"
          defaultValue="2026-11-17T07:30:00.000Z"
          min="2026-11-10T00:00:00Z"
          max="2026-11-30T00:00:00Z"
          isDateUnavailable={(date) => date === '2026-11-21'}
          onValueChange={onValueChange}
        />,
      );
      for (const text of ['31/11/2026 14:30', '14/11/2026 25:00']) {
        type(text);
        leave();
        expect(message()).toBe('Invalid date');
        expect(input()).toHaveValue(text);
        expect(input()).toHaveAttribute('aria-invalid', 'true');
      }
      // Before `min` on its own day, after `max`, and on a day isDateUnavailable locks.
      for (const text of ['10/11/2026 06:30', '30/11/2026 07:30', '21/11/2026 10:00']) {
        type(text);
        leave();
        expect(message()).toBe('This date is not available');
        expect(input()).toHaveValue(text);
      }
      expect(hidden()).toHaveValue('2026-11-17T07:30:00.000Z');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('writes the text in a new timeZone without reporting it', () => {
      const onValueChange = vi.fn();
      const props = {
        name: 'at',
        defaultValue: '2026-11-14T07:30:00.000Z',
        onValueChange,
      };
      const { rerender } = render(<DTP {...props} />);
      expect(input()).toHaveValue('14/11/2026 14:30');
      rerender(<DTP {...props} timeZone="UTC" />);
      expect(input()).toHaveValue('14/11/2026 07:30');
      expect(hidden()).toHaveValue('2026-11-14T07:30:00.000Z');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('commits on Ctrl+Enter in a form and submits the new instant', async () => {
      // The parent refuses the value, so nothing renders it: what the form gets was written on the
      // keydown itself, as Firefox submits right after it, Ctrl held or not.
      const onValueChange = vi.fn();
      const submitted: unknown[] = [];
      render(
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitted.push(new FormData(event.currentTarget).get('at'));
          }}
        >
          <DTP name="at" value={null} onValueChange={onValueChange} />
        </form>,
      );
      type('14/11/2026 9');
      expect(key('Enter', { ctrlKey: true })).toBe(true);
      expect(onValueChange).toHaveBeenCalledWith('2026-11-14T02:00:00.000Z');
      expect(hidden()).toHaveValue('2026-11-14T02:00:00.000Z');
      input().form!.requestSubmit();
      expect(submitted).toEqual(['2026-11-14T02:00:00.000Z']);
      await aTaskLater();
      expect(hidden()).toHaveValue('');
    });
  });

  describe('form and Field', () => {
    it("submits the instant in UTC, and '' without a value; form goes on both inputs", () => {
      const { container } = render(
        <>
          <form id="booking" />
          <DTP name="at" form="booking" defaultValue="2026-11-14T14:30:00+07:00" />
        </>,
      );
      const form = container.querySelector('form')!;
      expect(input()).toHaveAttribute('form', 'booking');
      expect(hidden()).toHaveAttribute('form', 'booking');
      expect(input()).toHaveValue('14/11/2026 14:30');
      expect(new FormData(form).get('at')).toBe('2026-11-14T07:30:00.000Z');
      type('');
      leave();
      expect(new FormData(form).get('at')).toBe('');
      expect(hidden()).toHaveAttribute('name', 'at');
    });

    it('resets to defaultValue, drops the message and closes', async () => {
      const { container } = render(
        <form>
          <DTP name="at" defaultValue="2026-11-14T07:30:00.000Z" />
        </form>,
      );
      type('abc');
      leave();
      expect(message()).toBe('Invalid date');
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      container.querySelector('form')!.reset();
      await aTaskLater();
      expect(input()).toHaveValue('14/11/2026 14:30');
      expect(hidden()).toHaveValue('2026-11-14T07:30:00.000Z');
      expect(isOpen()).toBe(false);
      expect(message()).toBeNull();
    });

    it('disables the input, the button and the hidden input together', () => {
      render(<DTP name="at" disabled />);
      expect(input()).toBeDisabled();
      expect(button()).toBeDisabled();
      expect(hidden()).toBeDisabled();
      expect(root()).toHaveAttribute('data-disabled');
    });

    it('takes label, description, required and disabled from a Field, and gives it its message', () => {
      render(
        <Field label="Meeting" description="Hanoi time." required>
          <DateTimePicker locale="vi-VN" timeZone="Asia/Ho_Chi_Minh" />
        </Field>,
      );
      expect(input()).toBe(screen.getByRole('textbox', { name: 'Meeting' }));
      expect(input()).toBeRequired();
      const description = screen.getByText('Hanoi time.');
      expect(input().getAttribute('aria-describedby')!.split(' ')).toContain(description.id);
      type('abc');
      leave();
      expect(document.querySelector('.flg-date-time-picker .flg-field-error')).toBeNull();
      const described = input().getAttribute('aria-describedby')!.split(' ');
      expect(document.getElementById(described[described.length - 1]!)?.textContent).toBe(
        'Invalid date',
      );
      cleanup();
      render(
        <Field label="Meeting" disabled>
          <DateTimePicker name="at" />
        </Field>,
      );
      expect(input()).toBeDisabled();
      expect(button()).toBeDisabled();
      expect(hidden()).toBeDisabled();
    });

    it('opens nothing while read-only or disabled; a day or a time pressed in a popup open while read-only changes nothing', () => {
      const onValueChange = vi.fn();
      const { rerender } = render(<DTP readOnly onValueChange={onValueChange} />);
      expect(input()).toHaveAttribute('readonly');
      expect(button()).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(button());
      key('ArrowDown', { altKey: true });
      expect(isOpen()).toBe(false);
      rerender(<DTP disabled onValueChange={onValueChange} />);
      fireEvent.click(button());
      expect(isOpen()).toBe(false);
      cleanup();
      // A popup opened by a prop can show while read-only.
      render(
        <DTP
          readOnly
          defaultOpen
          defaultValue="2026-11-17T07:30:00.000Z"
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(day('2026-11-20'));
      expect(document.activeElement).not.toBe(list());
      fireEvent.click(row('16:00')!);
      focusList();
      listKey('Enter');
      listKey(' ');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(input()).toHaveValue('17/11/2026 14:30');
      expect(isOpen()).toBe(true);
    });

    it('asks a controlling parent instead of opening', () => {
      const onOpenChange = vi.fn();
      render(<DTP open={false} onOpenChange={onOpenChange} />);
      fireEvent.click(button());
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(isOpen()).toBe(false);
      expect(document.querySelector('.flg-calendar')).toBeNull();
    });
  });

  describe('dev warnings', () => {
    it('ignores a value, defaultValue, min or max that is no instant', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const local = '2026-11-14T14:30';
      render(
        <DTP defaultValue={local} min={local} max={local} value={local} onValueChange={() => {}} />,
      );
      for (const name of ['value', 'defaultValue', 'min', 'max']) {
        expect(warn).toHaveBeenCalledWith(
          `${WARN_PREFIX} <DateTimePicker> ${name} is not an ISO 8601 date-time with an offset (Z or +hh:mm); it is ignored.`,
        );
      }
      expect(input()).toHaveValue('');
    });

    it('ignores min after max', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<DTP defaultOpen min="2026-11-14T12:00:00Z" max="2026-11-14T01:00:00Z" />);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateTimePicker> min is after max; both are ignored.`,
      );
      expect(rows()).toHaveLength(48);
    });

    it("uses 30, the locale's hour cycle and minute for a bad step, hourCycle or precision", () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <DTP
          defaultOpen
          defaultValue="2026-11-14T07:30:15.000Z"
          step={0}
          // @ts-expect-error a value the types refuse
          hourCycle="h24"
          // @ts-expect-error a value the types refuse
          precision="hour"
        />,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateTimePicker> step is a whole number of minutes from 1 to 1440; 30 is used.`,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateTimePicker> hourCycle is 'h12' or 'h23'; the one of the locale is used.`,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateTimePicker> precision is 'minute' or 'second'; 'minute' is used.`,
      );
      expect(rows()).toHaveLength(48);
      expect(input()).toHaveValue('14/11/2026 14:30');
    });

    it('uses the zone of the device for a timeZone Intl does not know', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const options = { hourCycle: 'h23', precision: 'minute' } as const;
      const machineText = instantText(
        Date.parse('2026-11-14T07:30:00.000Z'),
        machineTimeZone(),
        'vi-VN',
        options,
      );
      // Asia/Ho_Chi_Minh is the zone of Vietnam; "Asia/Hanoi" is a common slip, and no zone.
      const { rerender } = render(
        <DTP timeZone="Asia/Hanoi" defaultValue="2026-11-14T07:30:00.000Z" />,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateTimePicker> timeZone is not a time zone Intl knows; the zone of the device is used.`,
      );
      expect(input()).toHaveValue(machineText);
      fireEvent.click(button());
      expect(rows()).toHaveLength(48);
      // A zone that goes bad while the popup is open is no zone either.
      rerender(<DTP timeZone="UTC" defaultValue="2026-11-14T07:30:00.000Z" />);
      expect(input()).toHaveValue('14/11/2026 07:30');
      rerender(<DTP timeZone="Asia/Hanoi" defaultValue="2026-11-14T07:30:00.000Z" />);
      expect(input()).toHaveValue(machineText);
      expect(isOpen()).toBe(true);
      expect(rows()).toHaveLength(48);
    });
  });

  describe('review focus', () => {
    it('shows its text after hydration in the zone of the machine, with no warning', async () => {
      const element = (
        <DateTimePicker
          aria-label="Meeting"
          locale="vi-VN"
          today="2026-11-14"
          name="at"
          defaultValue="2026-11-14T07:30:00.000Z"
        />
      );
      const container = document.createElement('div');
      container.innerHTML = renderToString(element);
      document.body.append(container);
      const error = vi.spyOn(console, 'error');
      let hydrated: ReturnType<typeof hydrateRoot> | undefined;
      onTestFinished(() => {
        act(() => hydrated?.unmount());
        container.remove();
      });
      await act(async () => {
        hydrated = hydrateRoot(container, element);
      });
      expect(container.querySelector<HTMLInputElement>('input[type="text"]')!.value).toBe(
        instantText(Date.parse('2026-11-14T07:30:00.000Z'), machineTimeZone(), 'vi-VN', {
          hourCycle: 'h23',
          precision: 'minute',
        }),
      );
      expect(container.querySelector<HTMLInputElement>('input[type="hidden"]')!.value).toBe(
        '2026-11-14T07:30:00.000Z',
      );
      expect(error).not.toHaveBeenCalled();
    });

    it('hydrates in one render when it has a zone of its own', async () => {
      const onRender = vi.fn();
      const element = (
        <Profiler id="picker" onRender={onRender}>
          <DTP name="at" defaultValue="2026-11-14T07:30:00.000Z" />
        </Profiler>
      );
      const container = document.createElement('div');
      container.innerHTML = renderToString(element);
      document.body.append(container);
      let hydrated: ReturnType<typeof hydrateRoot> | undefined;
      onTestFinished(() => {
        act(() => hydrated?.unmount());
        container.remove();
      });
      await act(async () => {
        hydrated = hydrateRoot(container, element);
      });
      // The zone of the machine is not asked for, so nothing changes once the page is there.
      expect(onRender).toHaveBeenCalledTimes(1);
      expect(container.querySelector<HTMLInputElement>('input[type="text"]')!.value).toBe(
        '14/11/2026 14:30',
      );
    });

    it('shows its text in UTC when the machine reports a zone Intl does not know', async () => {
      // ICU reports 'Etc/Unknown' when it cannot tell the zone of the machine (TZ=XYZ, for one).
      const resolved = Intl.DateTimeFormat.prototype.resolvedOptions;
      vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (
        this: Intl.DateTimeFormat,
      ) {
        return { ...resolved.call(this), timeZone: 'Etc/Unknown' };
      });
      // The zone is read once a page; this test is a machine of its own, before and after.
      forgetMachineTimeZone();
      onTestFinished(forgetMachineTimeZone);
      const error = vi.spyOn(console, 'error');
      render(<DateTimePicker defaultValue="2026-11-14T07:30:00.000Z" locale="vi-VN" />);
      await aTaskLater();
      expect(input()).toHaveValue('14/11/2026 07:30');
      expect(error).not.toHaveBeenCalled();
    });

    it('keeps a value with an offset and seconds under minute precision', () => {
      const onValueChange = vi.fn();
      render(<DTP name="at" value="2026-11-14T14:30:15+07:00" onValueChange={onValueChange} />);
      expect(input()).toHaveValue('14/11/2026 14:30');
      expect(hidden()).toHaveValue('2026-11-14T07:30:15.000Z');
      leave();
      key('Enter');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('2026-11-14T07:30:15.000Z');
      fireEvent.click(button());
      expect(checkedTimes()).toEqual([]);
      focusList();
      expect(active()).toBe(row('14:30'));
      fireEvent.click(day('2026-11-18'));
      expect(onValueChange).toHaveBeenCalledWith('2026-11-18T07:30:00.000Z');
    });

    it('puts the text back a task after a controlled parent refuses a typed, a pressed day or a pressed time, and keeps no keyboard row from a refused opening', async () => {
      const held = { name: 'at', value: '2026-11-17T07:30:00.000Z', onValueChange: () => {} };
      render(<DTP {...held} />);
      type('18/11/2026 09:00');
      leave();
      await aTaskLater();
      expect(input()).toHaveValue('17/11/2026 14:30');
      fireEvent.click(button());
      fireEvent.click(day('2026-11-20'));
      await aTaskLater();
      expect(input()).toHaveValue('17/11/2026 14:30');
      expect(hidden()).toHaveValue('2026-11-17T07:30:00.000Z');
      expect(isOpen()).toBe(true);
      expect(day('2026-11-17').closest('td')).toHaveAttribute('aria-selected', 'true');
      expect(day('2026-11-20').closest('td')).not.toHaveAttribute('aria-selected', 'true');
      fireEvent.click(row('16:00')!);
      await aTaskLater();
      expect(input()).toHaveValue('17/11/2026 14:30');
      expect(hidden()).toHaveValue('2026-11-17T07:30:00.000Z');
      cleanup();
      // A parent that refuses an opening, then opens through `open`: no keyboard row is waiting.
      const { rerender } = render(<DTP {...held} open={false} onOpenChange={() => {}} />);
      fireEvent.click(button());
      expect(isOpen()).toBe(false);
      rerender(<DTP {...held} open onOpenChange={() => {}} />);
      expect(isOpen()).toBe(true);
      expect(active()).toBeNull();
      expect(list()).not.toHaveAttribute('aria-activedescendant');
    });

    it('follows daylight saving time in the column and on a pressed day', () => {
      const onValueChange = vi.fn();
      const newYork = { timeZone: 'America/New_York', onValueChange };
      // 02:30 on 7 March; 02:00 to 03:00 on the 8th does not exist in New York.
      render(<DTP {...newYork} defaultValue="2026-03-07T07:30:00.000Z" />);
      expect(input()).toHaveValue('07/03/2026 02:30');
      fireEvent.click(button());
      fireEvent.click(day('2026-03-08'));
      expect(onValueChange).toHaveBeenLastCalledWith('2026-03-08T07:30:00.000Z');
      expect(input()).toHaveValue('08/03/2026 03:30');
      expect(row('02:00')).toBeNull();
      expect(row('02:30')).toBeNull();
      expect(rows()).toHaveLength(46);
      expect(active()).toBe(row('03:30'));
      cleanup();
      render(<DTP {...newYork} />);
      type('08/03/2026 02:30');
      leave();
      expect(onValueChange).toHaveBeenLastCalledWith('2026-03-08T07:30:00.000Z');
      expect(input()).toHaveValue('08/03/2026 03:30');
      cleanup();
      // 01:00 to 02:00 on 1 November happens twice: one row, and it is the first.
      render(<DTP {...newYork} defaultValue="2026-11-01T12:00:00.000Z" />);
      fireEvent.click(button());
      expect(document.querySelectorAll('[data-time="01:30"]')).toHaveLength(1);
      expect(rows()).toHaveLength(48);
      fireEvent.click(row('01:30')!);
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11-01T05:30:00.000Z');
    });

    it('keeps the instant held when its checked row is chosen, the second of a repeated hour too', () => {
      const onValueChange = vi.fn();
      const newYork = { name: 'at', timeZone: 'America/New_York', onValueChange };
      // 06:30 in UTC is 01:30 in New York for the second time on 1 November, in EST.
      render(<DTP {...newYork} defaultValue="2026-11-01T06:30:00.000Z" />);
      expect(input()).toHaveValue('01/11/2026 01:30');
      fireEvent.click(button());
      expect(checkedTimes()).toEqual(['01:30']);
      fireEvent.click(row('01:30')!);
      expect(isOpen()).toBe(false);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('2026-11-01T06:30:00.000Z');
      fireEvent.click(button());
      focusList();
      expect(active()).toBe(row('01:30'));
      expect(listKey('Enter')).toBe(false);
      expect(isOpen()).toBe(false);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('2026-11-01T06:30:00.000Z');
      expect(document.activeElement).toBe(input());
      cleanup();
      // The first 01:30, in EDT, is kept as well.
      render(<DTP {...newYork} defaultValue="2026-11-01T05:30:00.000Z" />);
      fireEvent.click(button());
      fireEvent.click(row('01:30')!);
      expect(isOpen()).toBe(false);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('2026-11-01T05:30:00.000Z');
    });

    it("takes today in its zone, not on the machine's calendar", () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      // 20:00 in UTC on the 14th is 03:00 on the 15th in Hanoi.
      vi.setSystemTime(Date.parse('2026-11-14T20:00:00Z'));
      const onValueChange = vi.fn();
      render(
        <DateTimePicker
          aria-label="Meeting"
          locale="vi-VN"
          timeZone="Asia/Ho_Chi_Minh"
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(button());
      expect(day('2026-11-15')).toHaveAttribute('aria-current', 'date');
      expect(document.activeElement).toBe(day('2026-11-15'));
      fireEvent.click(row('08:00')!);
      expect(onValueChange).toHaveBeenCalledWith('2026-11-15T01:00:00.000Z');
    });
  });
});
