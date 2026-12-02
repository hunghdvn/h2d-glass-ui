import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { Field } from '../field/Field';
import { TimePicker } from './TimePicker';

// jsdom has no Popover API. This stand-in is enough for the list to render, as for a DatePicker.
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

const input = () => screen.getByRole<HTMLInputElement>('combobox');
const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Choose time' });
const hidden = () => document.querySelector<HTMLInputElement>('input[type="hidden"]')!;
const root = () => document.querySelector<HTMLElement>('.flg-time-picker')!;
const list = () => document.querySelector<HTMLElement>('.flg-time-list')!;
const option = (time: string) => document.querySelector<HTMLElement>(`[data-time="${time}"]`)!;
const options = () => Array.from(document.querySelectorAll<HTMLElement>('.flg-time-option'));
const active = () => document.querySelector<HTMLElement>('[data-highlighted]');
const isOpen = () => button().getAttribute('aria-expanded') === 'true';
const type = (text: string) => fireEvent.change(input(), { target: { value: text } });
const key = (name: string, init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(input(), { key: name, ...init });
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
const times = () => options().map((o) => o.dataset.time);

/** A TimePicker with a name, on a locale whose list is 24-hour unless a test says otherwise. */
function TP(props: Partial<ComponentProps<typeof TimePicker>>) {
  return <TimePicker aria-label="Start" locale="vi-VN" {...props} />;
}

describe('TimePicker', () => {
  beforeEach(() => {
    resetDevWarnings();
    // jsdom's document has no focus once the input is blurred, which would read as a window switch.
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  describe('markup', () => {
    it('renders the text, the hidden value and no rows on the server', () => {
      const html = renderToString(<TP name="start" defaultValue="14:30" />);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const text = doc.querySelector<HTMLInputElement>('input[role="combobox"]')!;
      expect(text.value).toBe('14:30');
      expect(text.getAttribute('aria-expanded')).toBe('false');
      expect(doc.querySelector<HTMLInputElement>('input[type="hidden"]')?.value).toBe('14:30');
      expect(doc.querySelector('.flg-time-option')).toBeNull();
      const us = new DOMParser().parseFromString(
        renderToString(<TimePicker aria-label="Start" locale="en-US" defaultValue="14:30" />),
        'text/html',
      );
      expect(n(us.querySelector<HTMLInputElement>('input[role="combobox"]')?.value)).toBe(
        '2:30 PM',
      );
    });

    it('is a frame with a combobox and a clock button out of the Tab order', () => {
      render(<TP name="start" />);
      expect(root()).toHaveClass('flg-date-picker', 'flg-time-picker');
      expect(root()).toHaveAttribute('data-size', 'md');
      expect(input()).toHaveAttribute('aria-autocomplete', 'none');
      expect(input()).toHaveAttribute('autocomplete', 'off');
      expect(input()).toHaveAttribute('aria-controls', list().id);
      expect(button()).toHaveAttribute('tabindex', '-1');
      expect(button()).toHaveAttribute('aria-haspopup', 'listbox');
      expect(button().querySelector('circle')).toHaveAttribute('r', '10');
      // A press on the button or the list must not take the focus from the input.
      expect(fireEvent.mouseDown(button())).toBe(false);
      expect(fireEvent.mouseDown(list())).toBe(false);
      expect(list()).toHaveAttribute('popover', 'auto');
      expect(list()).toHaveAttribute('role', 'listbox');
      expect(list()).toHaveClass('flg-surface', 'flg-menu', 'flg-select-listbox', 'flg-time-list');
      expect(list().getAttribute('aria-label')).toBe('Choose time');
    });

    it('takes the pattern of the locale as its placeholder, unless one is given', () => {
      const { rerender } = render(<TP />);
      expect(input()).toHaveAttribute('placeholder', 'hh:mm');
      rerender(<TP locale="en-US" />);
      expect(n(input().getAttribute('placeholder'))).toBe('hh:mm AM');
      rerender(<TP precision="second" />);
      expect(input()).toHaveAttribute('placeholder', 'hh:mm:ss');
      rerender(<TP placeholder="Pick" />);
      expect(input()).toHaveAttribute('placeholder', 'Pick');
    });

    it('takes every word from labels', () => {
      render(
        <TP
          defaultOpen
          labels={{
            openList: 'Chọn giờ',
            list: 'Danh sách giờ',
            invalidTime: 'Giờ sai',
            unavailableTime: 'Giờ đã kín',
          }}
        />,
      );
      expect(screen.getByRole('button', { name: 'Chọn giờ' })).toBeInTheDocument();
      expect(list().getAttribute('aria-label')).toBe('Danh sách giờ');
      type('25:70');
      leave();
      expect(document.querySelector('.flg-field-error')?.textContent).toBe('Giờ sai');
      cleanup();
      render(<TP min="06:00" labels={{ unavailableTime: 'Giờ đã kín' }} />);
      type('05:30');
      leave();
      expect(document.querySelector('.flg-field-error')?.textContent).toBe('Giờ đã kín');
    });

    it('sends ref, id, required, aria-* and HTML props to the input; className and style to the root', () => {
      const ref = createRef<HTMLInputElement>();
      render(
        <TimePicker
          aria-label="Start"
          ref={ref}
          id="start-time"
          required
          aria-describedby="hint"
          data-probe="x"
          className="mine"
          style={{ width: 200 }}
        />,
      );
      expect(ref.current).toBe(input());
      expect(input()).toHaveAttribute('id', 'start-time');
      expect(input()).toBeRequired();
      expect(input()).toHaveAttribute('aria-describedby', 'hint');
      expect(input()).toHaveAttribute('data-probe', 'x');
      expect(root()).toHaveClass('mine');
      expect(root().style.width).toBe('200px');
      expect(root()).not.toHaveAttribute('data-probe');
    });
  });

  describe('the list', () => {
    it('lists the times of step from min to max and checks the value', () => {
      render(<TP defaultOpen min="06:00" max="22:00" defaultValue="08:30" />);
      expect(options()).toHaveLength(33);
      expect(times()[0]).toBe('06:00');
      expect(times()[32]).toBe('22:00');
      const checked = options().filter((o) => o.getAttribute('aria-selected') === 'true');
      expect(checked.map((o) => o.dataset.time)).toEqual(['08:30']);
      expect(checked[0]!.querySelector('svg')).not.toBeNull();
      expect(options().filter((o) => o.querySelector('svg'))).toHaveLength(1);
      expect(list().querySelector('.flg-time-option-period')).toBeNull();
    });

    it('writes en-US rows as clock then period, and ko-KR with the period first', () => {
      const { unmount } = render(<TP locale="en-US" defaultOpen defaultValue="08:30" />);
      const row = option('08:30');
      expect(n(row.getAttribute('aria-label'))).toBe('8:30 AM');
      const spans = Array.from(row.children).map((c) => c.className);
      expect(spans).toEqual([
        'flg-menu-item-icon',
        'flg-time-option-clock',
        'flg-time-option-period',
      ]);
      expect(row.querySelector('.flg-time-option-clock')?.textContent).toBe('8:30');
      expect(row.querySelector('.flg-time-option-period')?.textContent).toBe('AM');
      unmount();
      render(<TP locale="ko-KR" hourCycle="h12" defaultOpen step={30} />);
      const ko = option('14:30');
      const period = new Intl.DateTimeFormat('ko-KR', {
        hour: 'numeric',
        minute: '2-digit',
        hourCycle: 'h12',
        timeZone: 'UTC',
      })
        .formatToParts(Date.UTC(2026, 0, 1, 14, 30))
        .find((p) => p.type === 'dayPeriod')!.value;
      const order = Array.from(ko.children).map((c) => c.className);
      expect(order).toEqual([
        'flg-menu-item-icon',
        'flg-time-option-period',
        'flg-time-option-clock',
      ]);
      expect(ko.querySelector('.flg-time-option-period')?.textContent).toBe(period);
      expect(ko.querySelector('.flg-time-option-clock')?.textContent).toBe('2:30');
    });

    it('counts from min with an odd step, and lists 1440 rows at step 1', () => {
      const { rerender } = render(<TP defaultOpen step={45} min="08:15" />);
      expect(times().slice(0, 3)).toEqual(['08:15', '09:00', '09:45']);
      expect(options()).toHaveLength(21);
      rerender(<TP defaultOpen step={1} />);
      expect(options()).toHaveLength(1440);
      expect(times()[0]).toBe('00:00');
      expect(times()[1439]).toBe('23:59');
    });

    it('keeps the rows isTimeUnavailable locks, and does not choose them', () => {
      const onValueChange = vi.fn();
      render(
        <TP defaultOpen onValueChange={onValueChange} isTimeUnavailable={(t) => t === '12:00'} />,
      );
      expect(option('12:00')).toHaveAttribute('aria-disabled', 'true');
      expect(option('12:30')).not.toHaveAttribute('aria-disabled');
      fireEvent.click(option('12:00'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(true);
    });

    it('lists minutes with precision second and chooses :00', () => {
      const onValueChange = vi.fn();
      render(<TP name="s" precision="second" defaultOpen onValueChange={onValueChange} />);
      expect(option('09:00')).not.toBeNull();
      expect(option('09:00:00')).toBeNull();
      fireEvent.click(option('09:00'));
      expect(onValueChange).toHaveBeenCalledWith('09:00:00');
      expect(hidden()).toHaveValue('09:00:00');
      expect(input()).toHaveValue('09:00:00');
    });
  });

  describe('opening', () => {
    // [opened by, value, row of the keyboard (null for none)]
    const table: Array<[string, string | undefined, string | null]> = [
      ['down', '09:00', '09:00'],
      ['up', '09:00', '09:00'],
      ['down', '08:31', '08:30'],
      ['up', '08:31', '08:30'],
      ['down', undefined, '00:00'],
      ['up', undefined, '23:30'],
      ['alt', '09:00', null],
      ['alt', undefined, null],
      ['button', '09:00', null],
      ['button', undefined, null],
    ];
    it.each(table)('puts the keyboard row by the table: %s, value %s', (how, value, row) => {
      render(<TP defaultValue={value} />);
      if (how === 'down') key('ArrowDown');
      else if (how === 'up') key('ArrowUp');
      else if (how === 'alt') key('ArrowDown', { altKey: true });
      else {
        expect(document.activeElement).not.toBe(input());
        fireEvent.click(button());
        expect(document.activeElement).toBe(input());
      }
      expect(isOpen()).toBe(true);
      expect(input()).toHaveAttribute('aria-expanded', 'true');
      if (row === null) {
        expect(active()).toBeNull();
        expect(input()).not.toHaveAttribute('aria-activedescendant');
      } else {
        expect(active()).toBe(option(row));
        expect(input().getAttribute('aria-activedescendant')).toBe(option(row).id);
      }
    });

    it('puts the focus in the input on a press of the button, so that the keys reach the list', () => {
      render(<TP defaultValue="09:00" />);
      expect(document.activeElement).toBe(document.body);
      fireEvent.click(button());
      expect(document.activeElement).toBe(input());
      key('ArrowDown');
      expect(active()).toBe(option('09:00'));
    });

    it('also opens on defaultOpen and open with no keyboard row', () => {
      render(<TP defaultOpen defaultValue="09:00" />);
      expect(isOpen()).toBe(true);
      expect(active()).toBeNull();
      cleanup();
      render(<TP open defaultValue="09:00" onOpenChange={() => {}} />);
      expect(isOpen()).toBe(true);
      expect(active()).toBeNull();
    });

    it('opens on the nearest time for a value off the step, the earlier on a tie, with no row checked', () => {
      render(<TP defaultValue="08:31" />);
      key('ArrowDown');
      expect(active()).toBe(option('08:30'));
      expect(list().querySelector('[aria-selected="true"]')).toBeNull();
      cleanup();
      render(<TP defaultValue="08:45" />);
      key('ArrowDown');
      expect(active()).toBe(option('08:30'));
    });

    it('reads typed text before opening, without judging text it cannot read', () => {
      const onValueChange = vi.fn();
      render(<TP onValueChange={onValueChange} />);
      type('1430');
      key('ArrowDown');
      expect(onValueChange).toHaveBeenCalledWith('14:30');
      expect(active()).toBe(option('14:30'));
      cleanup();
      render(<TP />);
      type('abc');
      key('ArrowDown');
      expect(isOpen()).toBe(true);
      expect(document.querySelector('.flg-field-error')).toBeNull();
      expect(input()).not.toHaveAttribute('aria-invalid');
    });

    it('keeps the held time when the same time is typed or chosen another way', () => {
      const onValueChange = vi.fn();
      render(<TP defaultValue="08:30:00" onValueChange={onValueChange} />);
      const kept = () => {
        expect(onValueChange).not.toHaveBeenCalled();
        expect(hidden().value).toBe('08:30:00');
        expect(input().value).toBe('08:30');
      };
      type('0830');
      leave();
      kept();
      type('0830');
      key('Enter');
      kept();
      fireEvent.click(button());
      fireEvent.click(option('08:30'));
      kept();
      type('0845');
      leave();
      expect(onValueChange).toHaveBeenCalledWith('08:45');
      expect(hidden().value).toBe('08:45');
    });

    it('keeps a held time that has no seconds at second precision', () => {
      const onValueChange = vi.fn();
      render(<TP precision="second" defaultValue="08:30" onValueChange={onValueChange} />);
      type('0830');
      leave();
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden().value).toBe('08:30');
    });

    it('asks a controlling parent instead of opening', () => {
      const onOpenChange = vi.fn();
      render(<TP open={false} onOpenChange={onOpenChange} />);
      fireEvent.click(button());
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(isOpen()).toBe(false);
    });

    it('keeps no keyboard row from an arrow a controlling parent refused', () => {
      const { rerender } = render(<TP open={false} onOpenChange={() => {}} defaultValue="09:00" />);
      key('ArrowDown');
      expect(isOpen()).toBe(false);
      // The parent opens the list later, from its own button: opening through `open` places no row.
      rerender(<TP open onOpenChange={() => {}} defaultValue="09:00" />);
      expect(isOpen()).toBe(true);
      expect(active()).toBeNull();
      expect(input()).not.toHaveAttribute('aria-activedescendant');
      cleanup();
      // A parent that agrees opens on the row the arrow placed.
      function Agreeing() {
        const [open, setOpen] = useState(false);
        return <TP open={open} onOpenChange={setOpen} defaultValue="09:00" />;
      }
      render(<Agreeing />);
      key('ArrowDown');
      expect(isOpen()).toBe(true);
      expect(active()).toBe(option('09:00'));
    });

    it('opens nothing while read-only or disabled, and closes when it becomes disabled', () => {
      const { rerender } = render(<TP readOnly />);
      expect(button()).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(button());
      key('ArrowDown');
      expect(isOpen()).toBe(false);
      rerender(<TP disabled />);
      fireEvent.click(button());
      expect(isOpen()).toBe(false);
      rerender(<TP />);
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      rerender(<TP disabled />);
      expect(isOpen()).toBe(false);
    });
  });

  describe('keys while open', () => {
    it('moves the row with the arrows and stops at both ends', () => {
      render(<TP defaultValue="00:30" />);
      key('ArrowDown');
      expect(active()).toBe(option('00:30'));
      key('ArrowUp');
      expect(active()).toBe(option('00:00'));
      key('ArrowUp');
      expect(active()).toBe(option('00:00'));
      key('ArrowDown');
      expect(active()).toBe(option('00:30'));
      key('End');
      expect(active()).toBe(option('23:30'));
      key('ArrowDown');
      expect(active()).toBe(option('23:30'));
      key('Home');
      expect(active()).toBe(option('00:00'));
      expect(input().getAttribute('aria-activedescendant')).toBe(option('00:00').id);
    });

    it('chooses the keyboard row on Enter, closes, and does not submit the form', () => {
      const onValueChange = vi.fn();
      // jsdom does not submit on a synthetic Enter, so the cancelled default (the keyDown result) is
      // the evidence; the browser story (InAForm) covers the real submit.
      render(
        <form>
          <TP name="t" defaultValue="09:00" onValueChange={onValueChange} />
        </form>,
      );
      key('ArrowDown');
      key('ArrowDown');
      expect(active()).toBe(option('09:30'));
      key('ArrowUp');
      expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(false);
      expect(isOpen()).toBe(false);
      expect(input()).toHaveValue('09:00');
      expect(onValueChange).not.toHaveBeenCalled();
      key('ArrowDown');
      key('ArrowDown');
      key('Enter');
      expect(onValueChange).toHaveBeenCalledWith('09:30');
      expect(input()).toHaveValue('09:30');
      expect(hidden()).toHaveValue('09:30');
      expect(isOpen()).toBe(false);
    });

    it('does nothing on Enter over a locked row', () => {
      const onValueChange = vi.fn();
      render(
        <TP
          defaultValue="09:00"
          isTimeUnavailable={(t) => t === '09:30'}
          onValueChange={onValueChange}
        />,
      );
      key('ArrowDown');
      key('ArrowDown');
      expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(false);
      expect(isOpen()).toBe(true);
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('reads the typed text on Enter with no keyboard row, closes, and submits only the next time', () => {
      const onValueChange = vi.fn();
      render(
        <form>
          <TP name="t" onValueChange={onValueChange} />
        </form>,
      );
      key('ArrowDown', { altKey: true });
      type('1015');
      expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(false);
      expect(onValueChange).toHaveBeenCalledWith('10:15');
      expect(isOpen()).toBe(false);
      expect(hidden()).toHaveValue('10:15');
      // Closed, Enter is not cancelled: that is what lets the browser submit.
      expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(true);
    });

    // Firefox submits a form on Enter with Ctrl, Alt or Meta held; Chromium and WebKit do not.
    it('takes Enter with Ctrl, Alt or Meta held as Enter, so the open list never submits', () => {
      const onValueChange = vi.fn();
      render(
        <form>
          <TP name="t" defaultValue="09:00" onValueChange={onValueChange} />
        </form>,
      );
      key('ArrowDown', { altKey: true });
      type('1015');
      expect(fireEvent.keyDown(input(), { key: 'Enter', altKey: true })).toBe(false);
      expect(onValueChange).toHaveBeenLastCalledWith('10:15');
      expect(isOpen()).toBe(false);
      key('ArrowDown');
      key('ArrowDown');
      expect(fireEvent.keyDown(input(), { key: 'Enter', metaKey: true })).toBe(false);
      expect(onValueChange).toHaveBeenLastCalledWith('10:30');
      expect(isOpen()).toBe(false);
      // Closed, the text is read into the hidden input before the browser submits it.
      type('1130');
      expect(fireEvent.keyDown(input(), { key: 'Enter', ctrlKey: true })).toBe(true);
      expect(hidden()).toHaveValue('11:30');
    });

    it('reads no typed text on an arrow once read-only', () => {
      const onValueChange = vi.fn();
      const props = { open: true, onOpenChange: () => {}, defaultValue: '09:00', onValueChange };
      const { rerender } = render(<TP {...props} />);
      type('1015');
      // The app makes the field read-only while the list is open, before the text is left.
      rerender(<TP {...props} readOnly />);
      key('ArrowDown');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('09:00');
      expect(active()).toBe(option('09:00'));
    });

    it('reads typed text before an arrow places the row, and says nothing of text it cannot read', () => {
      const onValueChange = vi.fn();
      render(<TP defaultValue="09:00" onValueChange={onValueChange} />);
      key('ArrowDown');
      expect(active()).toBe(option('09:00'));
      type('1015');
      expect(active()).toBeNull();
      key('ArrowDown');
      expect(onValueChange).toHaveBeenCalledWith('10:15');
      expect(active()).toBe(option('10:00'));
      cleanup();
      render(<TP defaultValue="09:00" />);
      key('ArrowDown');
      type('abc');
      key('ArrowDown');
      expect(document.querySelector('.flg-field-error')).toBeNull();
      expect(active()).toBe(option('09:00'));
    });

    it('drops the keyboard row when text is typed, so Enter reads the text', () => {
      const onValueChange = vi.fn();
      render(<TP defaultValue="09:00" onValueChange={onValueChange} />);
      key('ArrowDown');
      expect(active()).not.toBeNull();
      type('0945');
      expect(active()).toBeNull();
      expect(input()).not.toHaveAttribute('aria-activedescendant');
      key('Enter');
      expect(onValueChange).toHaveBeenCalledWith('09:45');
      expect(input()).toHaveValue('09:45');
    });

    it('keeps the text on Alt+ArrowUp, and closes on Tab so that leaving reads it', () => {
      render(<TP defaultValue="09:00" />);
      key('ArrowDown', { altKey: true });
      type('abc');
      expect(fireEvent.keyDown(input(), { key: 'ArrowUp', altKey: true })).toBe(false);
      expect(isOpen()).toBe(false);
      expect(input()).toHaveValue('abc');
      cleanup();
      render(<TP />);
      key('ArrowDown');
      type('7');
      expect(fireEvent.keyDown(input(), { key: 'Tab' })).toBe(true);
      expect(isOpen()).toBe(false);
      leave();
      expect(input()).toHaveValue('07:00');
      expect(hidden()).toHaveValue('07:00');
    });

    it('never cancels Escape, open or closed', () => {
      render(<TP />);
      expect(fireEvent.keyDown(input(), { key: 'Escape' })).toBe(true);
      key('ArrowDown');
      expect(isOpen()).toBe(true);
      expect(fireEvent.keyDown(input(), { key: 'Escape' })).toBe(true);
    });
  });

  describe('the pointer', () => {
    it('chooses a row on a press and closes, with the focus kept in the input', () => {
      const onValueChange = vi.fn();
      render(<TP name="t" onValueChange={onValueChange} />);
      input().focus();
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      fireEvent.click(option('10:30'));
      expect(onValueChange).toHaveBeenCalledWith('10:30');
      expect(input()).toHaveValue('10:30');
      expect(hidden()).toHaveValue('10:30');
      expect(isOpen()).toBe(false);
      expect(document.activeElement).toBe(input());
    });

    it('moves nothing when the pointer goes over a row', () => {
      render(<TP defaultValue="09:00" />);
      key('ArrowDown');
      fireEvent.pointerMove(option('10:00'));
      fireEvent.mouseEnter(option('10:00'));
      fireEvent.mouseOver(option('10:00'));
      expect(active()).toBe(option('09:00'));
    });

    it('closes an open list on a second press of the button', () => {
      render(<TP />);
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      fireEvent.click(button());
      expect(isOpen()).toBe(false);
    });
  });

  describe('typing', () => {
    it('reads every typed form on leave and writes it back in the locale', () => {
      render(<TP />);
      for (const [typed, shown] of [
        ['1430', '14:30'],
        ['14h', '14:00'],
        ['9', '09:00'],
      ] as const) {
        type(typed);
        leave();
        expect(input()).toHaveValue(shown);
        expect(hidden()).toHaveValue(shown);
      }
      cleanup();
      render(<TP locale="en-US" />);
      type('2p');
      leave();
      expect(n(input().value)).toBe('2:00 PM');
      expect(hidden()).toHaveValue('14:00');
      type('2:30');
      leave();
      expect(n(input().value)).toBe('2:30 AM');
      expect(hidden()).toHaveValue('02:30');
    });

    it('keeps a typed time off the step, and follows a value the parent changes without reporting it', () => {
      const onValueChange = vi.fn();
      render(<TP value={null} onValueChange={onValueChange} name="t" />);
      type('08:31');
      leave();
      expect(onValueChange).toHaveBeenCalledWith('08:31');
      cleanup();
      onValueChange.mockClear();
      const view = render(<TP value="09:00" onValueChange={onValueChange} />);
      expect(input()).toHaveValue('09:00');
      view.rerender(<TP value="10:00" onValueChange={onValueChange} />);
      expect(input()).toHaveValue('10:00');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('keeps an uncontrolled typed time off the step', () => {
      render(<TP name="t" />);
      type('08:31');
      leave();
      expect(input()).toHaveValue('08:31');
      expect(hidden()).toHaveValue('08:31');
    });

    it('says "Invalid time" and "This time is not available", keeping text and value', () => {
      const message = () => document.querySelector<HTMLElement>('.flg-field-error')?.textContent;
      render(
        <TP defaultValue="09:00" name="t" min="06:00" isTimeUnavailable={(t) => t === '12:00'} />,
      );
      type('25:70');
      leave();
      expect(message()).toBe('Invalid time');
      expect(input()).toHaveValue('25:70');
      expect(hidden()).toHaveValue('09:00');
      expect(input()).toHaveAttribute('aria-invalid', 'true');
      type('05:30');
      leave();
      expect(message()).toBe('This time is not available');
      expect(hidden()).toHaveValue('09:00');
      type('12:00');
      leave();
      expect(message()).toBe('This time is not available');
      expect(input()).toHaveValue('12:00');
      expect(hidden()).toHaveValue('09:00');
    });
  });

  describe('form and Field', () => {
    it("submits HH:mm, HH:mm:ss at second precision, and '' without a value; form goes on both inputs", () => {
      const { rerender } = render(<TP name="t" form="f" defaultValue="14:30" />);
      expect(hidden()).toHaveValue('14:30');
      expect(hidden()).toHaveAttribute('form', 'f');
      expect(input()).toHaveAttribute('form', 'f');
      rerender(<TP name="t" precision="second" />);
      type('14:30:15');
      leave();
      expect(hidden()).toHaveValue('14:30:15');
      type('14:30');
      leave();
      expect(hidden()).toHaveValue('14:30:00');
      type('');
      leave();
      expect(hidden()).toHaveValue('');
      expect(hidden()).toHaveAttribute('name', 't');
    });

    it('resets to defaultValue, drops the message and closes', async () => {
      const { container } = render(
        <form>
          <TP name="t" defaultValue="09:00" />
        </form>,
      );
      type('abc');
      leave();
      expect(document.querySelector('.flg-field-error')).not.toBeNull();
      key('ArrowDown');
      expect(isOpen()).toBe(true);
      expect(document.querySelector('.flg-field-error')).not.toBeNull();
      container.querySelector('form')!.reset();
      await aTaskLater();
      expect(input()).toHaveValue('09:00');
      expect(hidden()).toHaveValue('09:00');
      expect(isOpen()).toBe(false);
      expect(document.querySelector('.flg-field-error')).toBeNull();
    });

    it('disables the input, the button and the hidden input together', () => {
      render(<TP name="t" disabled />);
      expect(input()).toBeDisabled();
      expect(button()).toBeDisabled();
      expect(hidden()).toBeDisabled();
    });

    it('takes label, description, required and disabled from a Field, and gives it its message', () => {
      render(
        <Field label="Start" description="Opening time." required>
          <TimePicker locale="vi-VN" />
        </Field>,
      );
      expect(input()).toBe(screen.getByRole('combobox', { name: 'Start' }));
      expect(input()).toBeRequired();
      const description = screen.getByText('Opening time.');
      expect(input().getAttribute('aria-describedby')!.split(' ')).toContain(description.id);
      type('abc');
      leave();
      expect(document.querySelector('.flg-time-picker .flg-field-error')).toBeNull();
      const described = input().getAttribute('aria-describedby')!.split(' ');
      expect(document.getElementById(described[described.length - 1]!)?.textContent).toBe(
        'Invalid time',
      );
      cleanup();
      render(
        <Field label="Start" disabled>
          <TimePicker name="t" />
        </Field>,
      );
      expect(input()).toBeDisabled();
      expect(button()).toBeDisabled();
    });
  });

  describe('dev warnings', () => {
    it('ignores a value, defaultValue, min or max that is no time', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <TP defaultValue="8:30" min="soon" max="24:00" value="8:30" onValueChange={() => {}} />,
      );
      for (const name of ['value', 'defaultValue', 'min', 'max']) {
        expect(warn).toHaveBeenCalledWith(
          `${WARN_PREFIX} <TimePicker> ${name} is not a time written HH:mm or HH:mm:ss; it is ignored.`,
        );
      }
      expect(input()).toHaveValue('');
    });

    it('ignores min after max', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<TP defaultOpen min="20:00" max="08:00" />);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <TimePicker> min is after max; both are ignored. A range that passes midnight is not supported.`,
      );
      expect(options()).toHaveLength(48);
    });

    it.each([0, 1.5, 1441, NaN])('uses 30 for a bad step: %s', (step) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<TP defaultOpen step={step} />);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <TimePicker> step is a whole number of minutes from 1 to 1440; 30 is used.`,
      );
      expect(options()).toHaveLength(48);
    });

    it('uses the defaults for an unknown hourCycle or precision', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <TP
          locale="en-US"
          defaultValue="14:30"
          // @ts-expect-error a value the types refuse
          hourCycle="h24"
          // @ts-expect-error a value the types refuse
          precision="hour"
        />,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <TimePicker> hourCycle is 'h12' or 'h23'; the one of the locale is used.`,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <TimePicker> precision is 'minute' or 'second'; 'minute' is used.`,
      );
      expect(n(input().value)).toBe('2:30 PM');
    });
  });

  describe('review focus', () => {
    it('keeps a value with seconds under minute precision', () => {
      const onValueChange = vi.fn();
      render(<TP name="t" defaultValue="08:30:00" onValueChange={onValueChange} />);
      expect(input()).toHaveValue('08:30');
      expect(hidden()).toHaveValue('08:30:00');
      key('ArrowDown', { altKey: true });
      expect(option('08:30').querySelector('svg')).not.toBeNull();
      // The popover is a stub here, so the list is closed by key, not by Escape.
      key('ArrowUp', { altKey: true });
      expect(isOpen()).toBe(false);
      leave();
      key('Enter');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden()).toHaveValue('08:30:00');
      cleanup();
      render(<TP name="t" defaultValue="08:30:15" onValueChange={onValueChange} />);
      expect(input()).toHaveValue('08:30');
      key('ArrowDown');
      expect(options().filter((o) => o.querySelector('svg'))).toHaveLength(0);
      expect(active()).toBe(option('08:30'));
    });

    it('puts the text back a task after a controlled parent refuses a row or a typed time', async () => {
      render(<TP name="t" value="09:00" onValueChange={() => {}} />);
      fireEvent.click(button());
      fireEvent.click(option('10:00'));
      await aTaskLater();
      expect(input()).toHaveValue('09:00');
      expect(hidden()).toHaveValue('09:00');
      type('1100');
      leave();
      await aTaskLater();
      expect(input()).toHaveValue('09:00');
      expect(hidden()).toHaveValue('09:00');
    });

    it('leaves keys to an input method while it composes', () => {
      const onValueChange = vi.fn();
      render(<TP defaultValue="09:00" onValueChange={onValueChange} />);
      key('ArrowDown', { isComposing: true });
      expect(isOpen()).toBe(false);
      key('ArrowUp', { isComposing: true });
      expect(isOpen()).toBe(false);
      key('ArrowDown');
      expect(isOpen()).toBe(true);
      type('1015');
      key('Enter', { isComposing: true });
      expect(isOpen()).toBe(true);
      expect(onValueChange).not.toHaveBeenCalled();
      key('ArrowDown');
      key('ArrowDown');
      const before = active();
      key('ArrowDown', { keyCode: 229 });
      expect(active()).toBe(before);
      key('ArrowUp', { isComposing: true });
      expect(active()).toBe(before);
    });

    it('keeps the keyboard row by its time when the rows change while open', () => {
      const { rerender } = render(<TP />);
      key('ArrowDown');
      key('End');
      expect(active()).toBe(option('23:30'));
      rerender(<TP max="12:00" />);
      expect(active()).toBeNull();
      expect(input()).not.toHaveAttribute('aria-activedescendant');
      key('ArrowDown');
      expect(active()).toBe(option('00:00'));
      cleanup();
      const view = render(<TP />);
      key('ArrowDown');
      for (let i = 0; i < 17; i += 1) key('ArrowDown');
      expect(active()).toBe(option('08:30'));
      view.rerender(<TP step={15} />);
      expect(active()).toBe(option('08:30'));
      expect(input().getAttribute('aria-activedescendant')).toBe(option('08:30').id);
    });
  });
});
