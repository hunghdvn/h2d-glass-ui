import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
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
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import type { CalendarRange } from '../calendar/Calendar';
import { Field } from '../field/Field';
import { DateRangePicker } from './DateRangePicker';
import { dateRangePresets } from './presets';

// jsdom has no Popover API. This stand-in is enough for the popup to render, as for a DatePicker.
const original = {
  showPopover: HTMLElement.prototype.showPopover,
  hidePopover: HTMLElement.prototype.hidePopover,
};
beforeAll(() => {
  HTMLElement.prototype.showPopover = () => {};
  HTMLElement.prototype.hidePopover = () => {};
});
afterAll(() => {
  Object.assign(HTMLElement.prototype, original);
});

/**
 * A window `px` wide: `matchMedia` answers each `(min-width: Npx)` query by it, as a browser does (the
 * `stubMatchMedia` of use-media-query.test.tsx). Returns a resize, which tells the lists that listen.
 */
function stubWidth(px: number) {
  let width = px;
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      const min = /\(min-width:\s*(\d+)px\)/.exec(query);
      return {
        get matches() {
          return min !== null && width >= Number(min[1]);
        },
        media: query,
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      };
    }),
  );
  return (next: number) =>
    act(() => {
      width = next;
      for (const listener of [...listeners]) listener();
    });
}

const root = () => document.querySelector<HTMLElement>('.flg-date-range-picker')!;
const start = () => document.querySelector<HTMLInputElement>('input[data-end="start"]')!;
const end = () => document.querySelector<HTMLInputElement>('input[data-end="end"]')!;
const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Choose dates' });
const popup = () => document.querySelector<HTMLElement>('.flg-date-range-popup')!;
const day = (iso: string) => document.querySelector<HTMLElement>(`button[data-date="${iso}"]`)!;
const hidden = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[type="hidden"][name="${name}"]`)!;
const type = (input: HTMLInputElement, text: string) =>
  fireEvent.change(input, { target: { value: text } });
// The input has the focus before it is left for nowhere, as in a browser: that leaves the control.
const leave = (input: HTMLInputElement) =>
  act(() => {
    input.focus();
    input.blur();
  });
const tab = (from: HTMLElement, to: HTMLElement) =>
  act(() => {
    from.focus();
    to.focus();
  });
const aTaskLater = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
const isOpen = () => button().getAttribute('aria-expanded') === 'true';
const message = () => document.querySelector('.flg-field-error')?.textContent ?? null;
const press = (iso: string) => fireEvent.click(day(iso));
const openFrom = (input: HTMLInputElement) => {
  act(() => input.focus());
  return fireEvent.keyDown(input, { key: 'ArrowDown', altKey: true });
};
// jsdom has no Popover API, and takes the popup for hidden: what is in it is found anyway.
const options = () => within(popup()).queryAllByRole('option', { hidden: true });
const option = (name: string) => within(popup()).getByRole('option', { name, hidden: true });
const list = () => within(popup()).getByRole('listbox', { hidden: true });
const chip = (name: string) => within(popup()).getByRole('button', { name, hidden: true });
const nextEnd = () => document.querySelector('[data-next]')?.getAttribute('data-end') ?? null;
const rangeDates = () =>
  Array.from(document.querySelectorAll<HTMLElement>('td[data-range] > button')).map(
    (cell) => cell.dataset.date,
  );
const nov = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `2026-11-${String(from + i).padStart(2, '0')}`);

/** A DateRangePicker in Vietnamese on a fixed "today", a Saturday, with weeks from Monday (R1). */
function DRP(props: Partial<ComponentProps<typeof DateRangePicker>>) {
  return (
    <DateRangePicker
      aria-label="Nghỉ phép"
      locale="vi-VN"
      today="2026-11-14"
      weekStartsOn={1}
      {...props}
    />
  );
}

describe('DateRangePicker', () => {
  beforeEach(() => {
    resetDevWarnings();
    // jsdom's document has no focus once an input is blurred, which would read as a window switch.
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    stubWidth(1280);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('markup', () => {
    it('renders both texts on the server, both hidden inputs and no calendar', () => {
      const html = renderToString(
        <DRP defaultValue={['2026-11-17', '2026-11-21']} startName="from" endName="to" />,
      );
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const texts = Array.from(doc.querySelectorAll<HTMLInputElement>('input[type="text"]'));
      expect(texts.map((input) => input.value)).toEqual(['17/11/2026', '21/11/2026']);
      expect(texts.map((input) => input.placeholder)).toEqual(['dd/mm/yyyy', 'dd/mm/yyyy']);
      const hiddenOf = (name: string) =>
        doc.querySelector<HTMLInputElement>(`input[type="hidden"][name="${name}"]`)?.value;
      expect(hiddenOf('from')).toBe('2026-11-17');
      expect(hiddenOf('to')).toBe('2026-11-21');
      expect(doc.querySelector('.flg-calendar')).toBeNull();
    });

    it('hydrates with no warning', async () => {
      const element = (
        <DRP defaultValue={['2026-11-17', '2026-11-21']} startName="from" endName="to" />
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
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      expect(error).not.toHaveBeenCalled();
    });

    it('is a frame with two inputs, an arrow and a button, in that Tab order', () => {
      render(<DRP />);
      expect(root()).toHaveClass('flg-date-picker', 'flg-date-range-picker');
      expect(root()).toHaveAttribute('data-size', 'md');
      const frame = root().querySelector('.flg-input')!;
      expect(frame).toHaveAttribute('data-size', 'md');
      const [first, arrow, last, calendar] = Array.from(frame.children);
      expect(frame.children).toHaveLength(4);
      expect(first).toBe(start());
      expect(start()).toHaveAttribute('data-end', 'start');
      expect(arrow).toHaveClass('flg-input-adornment', 'flg-date-range-arrow');
      expect(arrow).toHaveAttribute('aria-hidden', 'true');
      expect(arrow!.querySelector('svg')).not.toBeNull();
      expect(last).toBe(end());
      expect(end()).toHaveAttribute('data-end', 'end');
      expect(calendar).toBe(button());
      for (const input of [start(), end()]) {
        expect(input).toHaveAttribute('type', 'text');
        expect(input).toHaveAttribute('autocomplete', 'off');
        expect(input).toHaveClass('flg-date-range-input');
        expect(input).toHaveAttribute('placeholder', 'dd/mm/yyyy');
      }
      expect(button()).toHaveAttribute('type', 'button');
      expect(button()).toHaveClass('flg-date-picker-button');
      expect(button()).toHaveAttribute('aria-haspopup', 'dialog');
      expect(button()).toHaveAttribute('aria-expanded', 'false');
      expect(button()).toHaveAttribute('aria-controls', popup().id);
      // The DOM order is the Tab order: nothing moves a stop.
      expect(root().querySelectorAll('[tabindex]')).toHaveLength(0);
      expect(popup()).toHaveAttribute('popover', 'auto');
      expect(popup()).toHaveAttribute('role', 'dialog');
      expect(popup()).toHaveAttribute('aria-label', 'Choose dates');
      expect(popup()).toHaveClass('flg-surface', 'flg-date-picker-popup', 'flg-date-range-popup');
      expect(popup().querySelector('.flg-calendar')).toBeNull();
    });

    it('names each input after the control and its end', () => {
      render(
        <Field label="Nghỉ phép">
          <DateRangePicker locale="vi-VN" today="2026-11-14" />
        </Field>,
      );
      expect(screen.getByRole('textbox', { name: 'Nghỉ phép Start date' })).toBe(start());
      expect(screen.getByRole('textbox', { name: 'Nghỉ phép End date' })).toBe(end());
      // The label of the Field still points at the start input.
      expect(document.querySelector('label')).toHaveAttribute('for', start().id);
      cleanup();
      render(<DRP />);
      expect(screen.getByRole('textbox', { name: 'Nghỉ phép Start date' })).toBe(start());
      expect(screen.getByRole('textbox', { name: 'Nghỉ phép End date' })).toBe(end());
      expect(start()).not.toHaveAttribute('aria-label');
      expect(end()).not.toHaveAttribute('aria-label');
      cleanup();
      render(
        <>
          <span id="trip">Kỳ nghỉ</span>
          <DateRangePicker aria-labelledby="trip" />
        </>,
      );
      expect(screen.getByRole('textbox', { name: 'Kỳ nghỉ Start date' })).toBe(start());
      expect(screen.getByRole('textbox', { name: 'Kỳ nghỉ End date' })).toBe(end());
      cleanup();
      render(<DateRangePicker />);
      expect(screen.getByRole('textbox', { name: 'Start date' })).toBe(start());
      expect(screen.getByRole('textbox', { name: 'End date' })).toBe(end());
    });

    it('takes every word from labels', () => {
      render(
        <DRP
          presets={dateRangePresets()}
          min="2026-11-10"
          labels={{
            openCalendar: 'Chọn khoảng ngày',
            dialog: 'Khoảng ngày',
            start: 'Ngày bắt đầu',
            end: 'Ngày kết thúc',
            presets: 'Khoảng có sẵn',
            invalidDate: 'Ngày không hợp lệ',
            unavailableDate: 'Ngày này không chọn được',
            incompleteRange: 'Nhập đủ hai ngày',
            previousMonth: 'Tháng trước',
            nextMonth: 'Tháng sau',
          }}
        />,
      );
      expect(screen.getByRole('textbox', { name: 'Nghỉ phép Ngày bắt đầu' })).toBe(start());
      expect(screen.getByRole('textbox', { name: 'Nghỉ phép Ngày kết thúc' })).toBe(end());
      const open = screen.getByRole('button', { name: 'Chọn khoảng ngày' });
      expect(popup()).toHaveAttribute('aria-label', 'Khoảng ngày');
      fireEvent.click(open);
      expect(
        within(popup()).getByRole('listbox', { name: 'Khoảng có sẵn', hidden: true }),
      ).toBeInTheDocument();
      expect(
        within(popup()).getByRole('button', { name: 'Tháng trước', hidden: true }),
      ).toBeInTheDocument();
      expect(
        within(popup()).getByRole('button', { name: 'Tháng sau', hidden: true }),
      ).toBeInTheDocument();
      fireEvent.click(open);
      type(start(), 'abc');
      leave(start());
      expect(message()).toBe('Ngày không hợp lệ');
      type(start(), '01/11/2026');
      leave(start());
      expect(message()).toBe('Ngày này không chọn được');
      type(start(), '17/11/2026');
      leave(start());
      expect(message()).toBe('Nhập đủ hai ngày');
    });

    it('sends ref, id, autoFocus and HTML props to the start input, aria-describedby to both, className and style to the root', () => {
      const ref = createRef<HTMLInputElement>();
      // Not through DRP: a function component takes no ref on React 18.
      render(
        <DateRangePicker
          aria-label="Nghỉ phép"
          locale="vi-VN"
          ref={ref}
          id="leave"
          // The prop is what this test follows to the start input.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          title="When?"
          required
          aria-describedby="hint"
          className="mine"
          style={{ width: 300 }}
        />,
      );
      expect(ref.current).toBe(start());
      expect(start()).toHaveAttribute('id', 'leave');
      expect(end()).not.toHaveAttribute('id');
      expect(start()).toHaveFocus();
      expect(start()).toHaveAttribute('title', 'When?');
      expect(end()).not.toHaveAttribute('title');
      for (const input of [start(), end()]) {
        expect(input).toBeRequired();
        expect(input).toHaveAttribute('aria-describedby', 'hint');
        expect(input).not.toHaveClass('mine');
      }
      expect(root()).toHaveClass('mine');
      expect(root()).toHaveStyle({ width: '300px' });
    });
  });

  describe('typing', () => {
    it('calls onValueChange once both dates are typed', () => {
      const onValueChange = vi.fn();
      render(
        <>
          <DRP onValueChange={onValueChange} />
          <button type="button">Out</button>
        </>,
      );
      type(start(), '17/11/2026');
      tab(start(), end());
      expect(onValueChange).not.toHaveBeenCalled();
      // The button is the DateRangePicker's own: the text is read once the focus goes past it.
      type(end(), '21/11/2026');
      tab(end(), button());
      expect(onValueChange).not.toHaveBeenCalled();
      tab(button(), screen.getByRole('button', { name: 'Out' }));
      expect(onValueChange.mock.calls).toEqual([[['2026-11-17', '2026-11-21']]]);
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
    });

    it('swaps the dates typed in the wrong order when the second is left', () => {
      const onValueChange = vi.fn();
      render(<DRP startName="from" endName="to" onValueChange={onValueChange} />);
      type(start(), '21/11/2026');
      tab(start(), end());
      type(end(), '17/11/2026');
      leave(end());
      expect(onValueChange.mock.calls).toEqual([[['2026-11-17', '2026-11-21']]]);
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      expect(hidden('from')).toHaveValue('2026-11-17');
      expect(hidden('to')).toHaveValue('2026-11-21');
    });

    it('does not pair a date with the end of an input that keeps text, and pairs them as typed once that text is read', () => {
      const onValueChange = vi.fn();
      render(
        <DRP
          startName="from"
          endName="to"
          defaultValue={['2026-11-17', '2026-11-21']}
          onValueChange={onValueChange}
        />,
      );
      type(end(), '31/11/2026');
      leave(end());
      expect(message()).toBe('Invalid date');
      type(start(), '25/11/2026');
      leave(start());
      // 25 is not paired with 21, an end the input no longer shows: no swap, no value, no text lost.
      expect(onValueChange).not.toHaveBeenCalled();
      expect(start()).toHaveValue('25/11/2026');
      expect(end()).toHaveValue('31/11/2026');
      expect(message()).toBe('Invalid date');
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(hidden('from')).toHaveValue('2026-11-17');
      expect(hidden('to')).toHaveValue('2026-11-21');
      // Enter beside that text submits nothing.
      act(() => start().focus());
      expect(fireEvent.keyDown(start(), { key: 'Enter' })).toBe(false);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(hidden('from')).toHaveValue('2026-11-17');
      // The end typed again as the date it held: the pair is the one typed, swapped.
      type(end(), '21/11/2026');
      leave(end());
      expect(onValueChange.mock.calls).toEqual([[['2026-11-21', '2026-11-25']]]);
      expect(start()).toHaveValue('21/11/2026');
      expect(end()).toHaveValue('25/11/2026');
      expect(message()).toBeNull();
      expect(hidden('from')).toHaveValue('2026-11-21');
      expect(hidden('to')).toHaveValue('2026-11-25');
    });

    it('reads text that stays against the date typed beside it when the control is left', () => {
      const onValueChange = vi.fn();
      const renderIt = () =>
        render(
          <DRP
            maxDays={7}
            defaultValue={['2026-11-17', '2026-11-21']}
            onValueChange={onValueChange}
          />,
        );
      renderIt();
      type(end(), '30/11/2026');
      leave(end());
      expect(message()).toBe('This date is not available');
      type(start(), '25/11/2026');
      leave(start());
      // 25 to 30 is within 7 days: the end read against 25 is taken, and 21 is never paired with 25.
      expect(onValueChange.mock.calls).toEqual([[['2026-11-25', '2026-11-30']]]);
      expect(start()).toHaveValue('25/11/2026');
      expect(end()).toHaveValue('30/11/2026');
      expect(message()).toBeNull();
      cleanup();
      onValueChange.mockClear();
      // The same when the start said a fault of its own first: in the leave that reads it, the end is
      // read against the start as it now is.
      renderIt();
      type(end(), '30/11/2026');
      leave(end());
      type(start(), '40/11/2026');
      fireEvent.keyDown(start(), { key: 'Enter' });
      expect(message()).toBe('Invalid date');
      type(start(), '25/11/2026');
      leave(start());
      expect(onValueChange.mock.calls).toEqual([[['2026-11-25', '2026-11-30']]]);
      expect(message()).toBeNull();
    });

    describe('Enter after a date waited beside text that stays', () => {
      // What the form would submit: the hidden inputs as the keydown ends (see the RF1 test).
      let submitted: string[][];
      beforeEach(() => {
        submitted = [];
        const atTheKeydown = () => submitted.push([hidden('from').value, hidden('to').value]);
        document.addEventListener('keydown', atTheKeydown);
        onTestFinished(() => document.removeEventListener('keydown', atTheKeydown));
      });
      const picker = (props: Partial<ComponentProps<typeof DateRangePicker>>) => (
        <form>
          <DRP
            startName="from"
            endName="to"
            defaultValue={['2026-11-25', '2026-11-30']}
            {...props}
          />
        </form>
      );

      it('keeps the text that does not read and its message when a new locale comes, and writes the date beside it in the new locale', () => {
        const onValueChange = vi.fn();
        const { rerender } = render(picker({ onValueChange }));
        type(start(), '31/11/2026');
        leave(start());
        type(end(), '21/11/2026');
        leave(end());
        rerender(picker({ onValueChange, locale: 'en-US' }));
        expect(start()).toHaveValue('31/11/2026');
        expect(start().validationMessage).toBe('Invalid date');
        expect(end()).toHaveValue('11/21/2026');
        expect(document.querySelector('form')!.checkValidity()).toBe(false);
        // The held 25 is not submitted behind the text that does not read.
        act(() => end().focus());
        expect(fireEvent.keyDown(end(), { key: 'Enter' })).toBe(false);
        type(start(), '11/25/2026');
        act(() => start().focus());
        expect(fireEvent.keyDown(start(), { key: 'Enter' })).toBe(true);
        expect(submitted.pop()).toEqual(['2026-11-21', '2026-11-25']);
        expect(onValueChange.mock.calls).toEqual([[['2026-11-21', '2026-11-25']]]);
      });

      it('keeps a range the rules refused refused when the locale changes', () => {
        const onValueChange = vi.fn();
        const props = {
          maxDays: 7,
          defaultValue: ['2026-11-17', '2026-11-21'] as CalendarRange,
          onValueChange,
        };
        const { rerender } = render(picker(props));
        type(start(), '10/11/2026');
        type(end(), '30/11/2026');
        leave(end());
        expect(message()).toBe('This date is not available');
        rerender(picker({ ...props, locale: 'en-GB' }));
        expect(start()).toHaveValue('10/11/2026');
        expect(end()).toHaveValue('30/11/2026');
        expect(end().validationMessage).toBe('This date is not available');
        expect(document.querySelector('form')!.checkValidity()).toBe(false);
        expect(hidden('from').value).toBe('2026-11-17');
        expect(hidden('to').value).toBe('2026-11-21');
        expect(onValueChange).not.toHaveBeenCalled();
      });

      it('keeps an incomplete range said so when the locale changes', () => {
        const { rerender } = render(picker({}));
        type(end(), '');
        leave(end());
        expect(message()).toBe('Enter both dates');
        rerender(picker({ locale: 'en-US' }));
        expect(start()).toHaveValue('11/25/2026');
        expect(end()).toHaveValue('');
        expect(end().validationMessage).toBe('Enter both dates');
        expect(message()).toBe('Enter both dates');
        expect(document.querySelector('form')!.checkValidity()).toBe(false);
      });

      it('follows a value and a locale that change in one render', () => {
        const onValueChange = vi.fn();
        const { rerender } = render(picker({ value: ['2026-11-25', '2026-11-30'], onValueChange }));
        type(start(), '31/11/2026');
        leave(start());
        expect(message()).toBe('Invalid date');
        rerender(picker({ value: ['2026-12-01', '2026-12-05'], onValueChange, locale: 'en-US' }));
        expect(start()).toHaveValue('12/01/2026');
        expect(end()).toHaveValue('12/05/2026');
        expect(message()).toBeNull();
        expect(start().validationMessage).toBe('');
      });

      it('pairs the date that waited, in order, after a run of typos on both inputs', () => {
        const onValueChange = vi.fn();
        render(picker({ onValueChange }));
        type(start(), '31/11/2026');
        leave(start());
        type(end(), '21/11/2026');
        leave(end());
        type(end(), 'abc');
        leave(end());
        // The start read as the date it holds, beside the end's typo: nothing changes, 21 still waits.
        type(start(), '25/11/2026');
        leave(start());
        type(end(), '21/11/2026');
        act(() => end().focus());
        expect(fireEvent.keyDown(end(), { key: 'Enter' })).toBe(true);
        expect(submitted.pop()).toEqual(['2026-11-21', '2026-11-25']);
        expect(onValueChange.mock.calls).toEqual([[['2026-11-21', '2026-11-25']]]);
      });

      /** The run of typos above, then the end typed as 21 again and passed, unread, to the button. */
      const typosThenTheEndPassedUnread = () => {
        type(start(), '31/11/2026');
        leave(start());
        type(end(), '21/11/2026');
        leave(end());
        type(end(), 'abc');
        leave(end());
        type(start(), '25/11/2026');
        leave(start());
        act(() => end().focus());
        type(end(), '21/11/2026');
        // The button is the control's own: the focus going there reads nothing.
        act(() => button().focus());
      };

      it('submits the pair both texts say on Enter in either input, after the end was passed unread to the button', () => {
        // Enter with Ctrl, Alt or Meta held is Enter too.
        const cases = [
          [start, {}],
          [end, {}],
          [start, { altKey: true }],
          [end, { metaKey: true }],
        ] as const;
        for (const [into, held] of cases) {
          const onValueChange = vi.fn();
          render(picker({ onValueChange }));
          typosThenTheEndPassedUnread();
          act(() => into().focus());
          expect(fireEvent.keyDown(into(), { key: 'Enter', ...held })).toBe(true);
          expect(submitted.pop()).toEqual(['2026-11-21', '2026-11-25']);
          expect(onValueChange.mock.calls).toEqual([[['2026-11-21', '2026-11-25']]]);
          expect(start()).toHaveValue('21/11/2026');
          expect(end()).toHaveValue('25/11/2026');
          expect(message()).toBeNull();
          expect(end().validationMessage).toBe('');
          cleanup();
        }
      });

      it('gives the pair both texts say when the focus leaves from the button, after the end was passed unread', () => {
        const onValueChange = vi.fn();
        const { container } = render(
          <>
            {picker({ onValueChange })}
            <button type="button">Out</button>
          </>,
        );
        typosThenTheEndPassedUnread();
        tab(button(), screen.getByRole('button', { name: 'Out' }));
        expect(onValueChange.mock.calls).toEqual([[['2026-11-21', '2026-11-25']]]);
        expect(start()).toHaveValue('21/11/2026');
        expect(end()).toHaveValue('25/11/2026');
        expect(message()).toBeNull();
        expect(end()).not.toHaveAttribute('aria-invalid');
        // What a submit button sends now.
        const data = new FormData(container.querySelector('form')!);
        expect([data.get('from'), data.get('to')]).toEqual(['2026-11-21', '2026-11-25']);
      });
    });

    it('does not pair a date with the held end of an input whose text was passed unread', () => {
      const onValueChange = vi.fn();
      render(
        <>
          <DRP
            startName="from"
            endName="to"
            defaultValue={['2026-11-25', '2026-11-30']}
            onValueChange={onValueChange}
          />
          <button type="button">Out</button>
        </>,
      );
      act(() => end().focus());
      type(end(), 'abc');
      // Through the button and back to the start: the end's text is not read on the way.
      tab(end(), button());
      tab(button(), start());
      type(start(), '27/11/2026');
      tab(start(), end());
      // 27 is not paired with 30, an end the input does not show.
      expect(onValueChange).not.toHaveBeenCalled();
      tab(end(), screen.getByRole('button', { name: 'Out' }));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(start()).toHaveValue('27/11/2026');
      expect(end()).toHaveValue('abc');
      expect(message()).toBe('Invalid date');
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(hidden('from')).toHaveValue('2026-11-25');
      expect(hidden('to')).toHaveValue('2026-11-30');
    });

    it('does not submit the old date of an end the user emptied, on Enter or when the control is left', () => {
      const submitted: string[][] = [];
      const atTheKeydown = () => submitted.push([hidden('from').value, hidden('to').value]);
      document.addEventListener('keydown', atTheKeydown);
      onTestFinished(() => document.removeEventListener('keydown', atTheKeydown));
      for (const how of ['Enter', 'leave'] as const) {
        const onValueChange = vi.fn();
        render(
          <form>
            <DRP startName="from" endName="to" onValueChange={onValueChange} />
          </form>,
        );
        type(start(), '17/11/2026');
        leave(start());
        expect(message()).toBe('Enter both dates');
        // The end gets a date beside a typo in the start, and is emptied again.
        type(start(), 'abc');
        tab(start(), end());
        type(end(), '21/11/2026');
        tab(end(), start());
        tab(start(), end());
        type(end(), '');
        tab(end(), start());
        type(start(), '25/11/2026');
        if (how === 'Enter') {
          expect(fireEvent.keyDown(start(), { key: 'Enter' })).toBe(false);
          expect(submitted.pop()).toEqual(['', '']);
        } else leave(start());
        expect(onValueChange).not.toHaveBeenCalled();
        expect(end()).toHaveValue('');
        expect(message()).toBe('Enter both dates');
        expect(end()).toHaveAttribute('aria-invalid', 'true');
        expect(end().validationMessage).toBe('Enter both dates');
        expect(hidden('from')).toHaveValue('');
        expect(hidden('to')).toHaveValue('');
        cleanup();
      }
    });

    it('keeps saying a refused range on its new date when that date is one a draft holds', () => {
      const onValueChange = vi.fn();
      const { container } = render(
        <form>
          <DRP
            maxDays={7}
            defaultValue={['2026-11-17', '2026-11-21']}
            onValueChange={onValueChange}
          />
        </form>,
      );
      type(end(), '30/11/2026');
      leave(end());
      // Beside a typo in the start, the end's 30 is held in the draft, unpaired.
      type(start(), 'abc');
      leave(start());
      expect(message()).toBe('Invalid date');
      expect(end()).not.toHaveAttribute('aria-invalid');
      // The start back to the value's 17: 17 to 30 is too long, and 30 is the new date.
      type(start(), '17/11/2026');
      leave(start());
      expect(message()).toBe('This date is not available');
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(start()).not.toHaveAttribute('aria-invalid');
      expect(end().validationMessage).toBe('This date is not available');
      expect(container.querySelector('form')!.checkValidity()).toBe(false);
      expect(onValueChange).not.toHaveBeenCalled();
      act(() => start().focus());
      expect(fireEvent.keyDown(start(), { key: 'Enter' })).toBe(false);
      expect(message()).toBe('This date is not available');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it("does not give a range the rules refuse when an input goes back to the value's own date", () => {
      const onValueChange = vi.fn();
      render(
        <>
          <DRP
            maxDays={7}
            defaultValue={['2026-11-17', '2026-11-21']}
            onValueChange={onValueChange}
          />
          <button type="button">Out</button>
        </>,
      );
      type(end(), 'abc');
      leave(end());
      // Beside the end's typo, the start's 25 waits in the draft.
      type(start(), '25/11/2026');
      tab(start(), end());
      // The end says 30 now, unread on the way to the button and back to the start.
      type(end(), '30/11/2026');
      tab(end(), button());
      tab(button(), start());
      // The start back to the value's 17: 17 to 30 is too long.
      type(start(), '17/11/2026');
      tab(start(), end());
      expect(onValueChange).not.toHaveBeenCalled();
      tab(end(), screen.getByRole('button', { name: 'Out' }));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(message()).toBe('This date is not available');
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(start()).not.toHaveAttribute('aria-invalid');
    });

    it('gives one onValueChange for the two dates read on opening', () => {
      const onValueChange = vi.fn();
      render(<DRP onValueChange={onValueChange} />);
      act(() => end().focus());
      type(end(), '17/11/2026');
      // To the button and back to the start: neither input is read until the calendar opens.
      tab(end(), button());
      tab(button(), start());
      type(start(), '21/11/2026');
      openFrom(start());
      expect(onValueChange.mock.calls).toEqual([[['2026-11-17', '2026-11-21']]]);
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
    });

    it("puts the parent's range back in both inputs when it refuses the empty range Enter read", async () => {
      const onValueChange = vi.fn();
      render(
        <form>
          <DRP
            startName="from"
            endName="to"
            value={['2026-11-17', '2026-11-21']}
            onValueChange={onValueChange}
          />
        </form>,
      );
      type(start(), '');
      tab(start(), end());
      type(end(), '');
      expect(fireEvent.keyDown(end(), { key: 'Enter' })).toBe(true);
      expect(onValueChange.mock.calls).toEqual([[null]]);
      expect(hidden('from')).toHaveValue('');
      await aTaskLater();
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      expect(hidden('from')).toHaveValue('2026-11-17');
      expect(hidden('to')).toHaveValue('2026-11-21');
      expect(message()).toBeNull();
    });

    it("says one message at a time, the start's first, each input invalid on its own", () => {
      render(<DRP />);
      type(start(), '31/11/2026');
      tab(start(), end());
      expect(message()).toBe('Invalid date');
      expect(document.querySelectorAll('.flg-field-error')).toHaveLength(1);
      expect(start()).toHaveAttribute('aria-invalid', 'true');
      expect(end()).not.toHaveAttribute('aria-invalid');
      expect(root()).toHaveAttribute('data-invalid');
      type(end(), '40/11/2026');
      leave(end());
      expect(document.querySelectorAll('.flg-field-error')).toHaveLength(1);
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(start()).toHaveAttribute('aria-invalid', 'true');
      const said = document.querySelector('.flg-field-error')!;
      expect(start().getAttribute('aria-describedby')).toBe(said.id);
      expect(end().getAttribute('aria-describedby')).toBe(said.id);
      type(start(), '17/11/2026');
      leave(start());
      // The end's message now, the same words for its own text.
      expect(message()).toBe('Invalid date');
      expect(start()).not.toHaveAttribute('aria-invalid');
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(end().validationMessage).toBe('Invalid date');
      expect(start().validationMessage).toBe('');
    });

    it('refuses a typed range with an unavailable day inside, or too short or too long, on the input left', () => {
      const onValueChange = vi.fn();
      const typeRange = () => {
        type(start(), '17/11/2026');
        tab(start(), end());
        type(end(), '21/11/2026');
        leave(end());
      };
      const holiday = (date: string) => date === '2026-11-19';
      render(<DRP isDateUnavailable={holiday} onValueChange={onValueChange} />);
      typeRange();
      expect(message()).toBe('This date is not available');
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(start()).not.toHaveAttribute('aria-invalid');
      expect(end()).toHaveValue('21/11/2026');
      expect(onValueChange).not.toHaveBeenCalled();
      cleanup();
      render(
        <DRP isDateUnavailable={holiday} allowsUnavailableInRange onValueChange={onValueChange} />,
      );
      typeRange();
      expect(message()).toBeNull();
      expect(onValueChange).toHaveBeenCalledWith(['2026-11-17', '2026-11-21']);
      onValueChange.mockClear();
      for (const rule of [{ maxDays: 3 }, { minDays: 10 }]) {
        cleanup();
        render(<DRP {...rule} onValueChange={onValueChange} />);
        typeRange();
        expect(message()).toBe('This date is not available');
        expect(end()).toHaveAttribute('aria-invalid', 'true');
        expect(onValueChange).not.toHaveBeenCalled();
      }
    });

    it('takes a typed range with an open end without asking isDateUnavailable about millions of days', () => {
      const onValueChange = vi.fn();
      let asked = 0;
      const holiday = (date: string) => {
        asked += 1;
        return date === '2026-12-25';
      };
      render(<DRP isDateUnavailable={holiday} onValueChange={onValueChange} />);
      type(start(), '01/01/2027');
      tab(start(), end());
      type(end(), '31/12/9999');
      leave(end());
      expect(message()).toBeNull();
      expect(onValueChange.mock.calls).toEqual([[['2027-01-01', '9999-12-31']]]);
      // At most a century of days inside, for each time the pair is judged; not 2.9 million.
      expect(asked).toBeLessThan(200_000);
    });

    it('keeps an incomplete range out of the value and says so on the empty input once the focus leaves the control', () => {
      const onValueChange = vi.fn();
      render(
        <>
          <DRP onValueChange={onValueChange} />
          <button type="button">Out</button>
        </>,
      );
      type(start(), '17/11/2026');
      tab(start(), end());
      expect(message()).toBeNull();
      tab(end(), button());
      expect(message()).toBeNull();
      tab(button(), screen.getByRole('button', { name: 'Out' }));
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(start()).not.toHaveAttribute('aria-invalid');
      expect(message()).toBe('Enter both dates');
      expect(end().validationMessage).toBe('Enter both dates');
      expect(start()).toHaveValue('17/11/2026');
      expect(onValueChange).not.toHaveBeenCalled();
      type(end(), '21/11/2026');
      leave(end());
      expect(message()).toBeNull();
      expect(end()).not.toHaveAttribute('aria-invalid');
      expect(end().validationMessage).toBe('');
      expect(onValueChange).toHaveBeenCalledWith(['2026-11-17', '2026-11-21']);
    });

    it('says the incomplete range on an end emptied and left in one go, and drops it once the other end is emptied too', () => {
      const onValueChange = vi.fn();
      render(<DRP defaultValue={['2026-11-17', '2026-11-21']} onValueChange={onValueChange} />);
      type(end(), '');
      leave(end());
      expect(message()).toBe('Enter both dates');
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(end().validationMessage).toBe('Enter both dates');
      expect(onValueChange).not.toHaveBeenCalled();
      type(start(), '');
      tab(start(), end());
      expect(onValueChange).toHaveBeenCalledWith(null);
      expect(message()).toBeNull();
      expect(end()).not.toHaveAttribute('aria-invalid');
      expect(end().validationMessage).toBe('');
    });

    it('drops the incomplete range said on an end when the parent clears the value', () => {
      const picker = (value: CalendarRange | null) => (
        <DRP value={value} onValueChange={() => {}} />
      );
      const { rerender } = render(picker(['2026-11-17', '2026-11-21']));
      type(end(), '');
      leave(end());
      expect(message()).toBe('Enter both dates');
      rerender(picker(null));
      expect(start()).toHaveValue('');
      expect(end()).toHaveValue('');
      expect(message()).toBeNull();
      expect(end()).not.toHaveAttribute('aria-invalid');
      expect(end().validationMessage).toBe('');
    });

    it('empties the value when both inputs are emptied', () => {
      const onValueChange = vi.fn();
      render(
        <DRP
          startName="from"
          endName="to"
          defaultValue={['2026-11-17', '2026-11-21']}
          onValueChange={onValueChange}
        />,
      );
      type(start(), '');
      tab(start(), end());
      expect(onValueChange).not.toHaveBeenCalled();
      type(end(), '');
      leave(end());
      expect(onValueChange.mock.calls).toEqual([[null]]);
      expect(message()).toBeNull();
      expect(hidden('from')).toHaveValue('');
      expect(hidden('to')).toHaveValue('');
    });

    it('submits both dates in order on Enter in the end input, before a render', () => {
      // What the form would submit: the hidden inputs as the keydown ends, before React renders
      // (`act` renders once the event is over; Firefox submits before that).
      const submitted: string[][] = [];
      const atTheKeydown = () => submitted.push([hidden('from').value, hidden('to').value]);
      document.addEventListener('keydown', atTheKeydown);
      onTestFinished(() => document.removeEventListener('keydown', atTheKeydown));
      // Enter with Ctrl held is Enter too: Firefox submits on it.
      for (const held of [{}, { ctrlKey: true }]) {
        const { container } = render(
          <form>
            <DRP startName="from" endName="to" />
          </form>,
        );
        type(start(), '21/11/2026');
        tab(start(), end());
        type(end(), '17/11/2026');
        expect(fireEvent.keyDown(end(), { key: 'Enter', ...held })).toBe(true);
        expect(submitted.pop()).toEqual(['2026-11-17', '2026-11-21']);
        const data = new FormData(container.querySelector('form')!);
        expect(data.get('from')).toBe('2026-11-17');
        expect(data.get('to')).toBe('2026-11-21');
        expect(start()).toHaveValue('17/11/2026');
        expect(end()).toHaveValue('21/11/2026');
        cleanup();
      }
    });

    it('keeps the range written on Enter in the hidden inputs through the render, for a parent that refuses it, as a DatePicker does', async () => {
      // Chromium and WebKit submit after React has rendered the keydown's updates: a render of the
      // hidden inputs would put the parent's range back before the submit reads them. A DatePicker
      // in the same place submits what Enter read, in every engine; so does this.
      render(
        <form>
          <DRP
            startName="from"
            endName="to"
            value={['2026-11-17', '2026-11-21']}
            onValueChange={() => {}}
          />
        </form>,
      );
      type(end(), '25/11/2026');
      expect(fireEvent.keyDown(end(), { key: 'Enter' })).toBe(true);
      // `fireEvent` runs in `act`: React has rendered by now.
      expect(hidden('from')).toHaveValue('2026-11-17');
      expect(hidden('to')).toHaveValue('2026-11-25');
      // A task later, when the submit has read them, they are the parent's range again.
      await aTaskLater();
      expect(hidden('from')).toHaveValue('2026-11-17');
      expect(hidden('to')).toHaveValue('2026-11-21');
      expect(end()).toHaveValue('21/11/2026');
    });

    it('does not submit an incomplete range on Enter, and says so on the empty input', () => {
      render(
        <form>
          <DRP startName="from" endName="to" />
        </form>,
      );
      type(start(), '17/11/2026');
      tab(start(), end());
      expect(fireEvent.keyDown(end(), { key: 'Enter' })).toBe(false);
      expect(message()).toBe('Enter both dates');
      expect(end()).toHaveAttribute('aria-invalid', 'true');
      expect(end().validationMessage).toBe('Enter both dates');
      expect(fireEvent.keyDown(start(), { key: 'Enter', metaKey: true })).toBe(false);
      expect(hidden('from').value).toBe('');
    });
  });

  describe('the popup', () => {
    it('opens two months from 640px and one below, wide with the presets column from 768px', () => {
      const calendar = () => popup().querySelector('.flg-calendar')!;
      const divider = () => popup().querySelector('.flg-divider[data-orientation="vertical"]');
      const group = () => within(popup()).queryByRole('group', { hidden: true });
      render(<DRP presets={dateRangePresets()} />);
      fireEvent.click(button());
      expect(popup()).toHaveAttribute('data-layout', 'wide');
      expect(calendar()).toHaveAttribute('data-months', '2');
      // The column, the divider, the calendar.
      expect(Array.from(popup().children)).toEqual([list(), divider(), calendar()]);
      expect(group()).toBeNull();
      cleanup();
      stubWidth(700);
      render(<DRP presets={dateRangePresets()} />);
      fireEvent.click(button());
      expect(popup()).toHaveAttribute('data-layout', 'medium');
      expect(calendar()).toHaveAttribute('data-months', '2');
      expect(group()).toHaveClass('flg-date-range-chips');
      expect(group()).toHaveAttribute('aria-label', 'Presets');
      expect(Array.from(popup().children)).toEqual([group(), calendar()]);
      expect(within(popup()).queryByRole('listbox', { hidden: true })).toBeNull();
      expect(divider()).toBeNull();
      cleanup();
      stubWidth(390);
      render(<DRP presets={dateRangePresets()} />);
      fireEvent.click(button());
      expect(popup()).toHaveAttribute('data-layout', 'phone');
      expect(calendar()).not.toHaveAttribute('data-months');
      expect(popup().querySelectorAll('.flg-calendar-grid')).toHaveLength(1);
      expect(group()).not.toBeNull();
      cleanup();
      stubWidth(1280);
      render(<DRP />);
      fireEvent.click(button());
      expect(popup()).toHaveAttribute('data-layout', 'wide');
      expect(within(popup()).queryByRole('listbox', { hidden: true })).toBeNull();
      expect(divider()).toBeNull();
      expect(Array.from(popup().children)).toEqual([calendar()]);
    });

    it('keeps the focus on its day when a resize changes the layout while the popup is open', () => {
      const titles = () =>
        Array.from(document.querySelectorAll('.flg-calendar-title')).map((t) => t.textContent);
      const resize = stubWidth(700);
      render(<DRP presets={dateRangePresets()} defaultValue={['2026-11-17', '2026-11-21']} />);
      fireEvent.click(button());
      act(() => day('2026-12-08').focus());
      resize(390);
      expect(popup()).toHaveAttribute('data-layout', 'phone');
      expect(titles()).toEqual(['tháng 12 năm 2026']);
      expect(day('2026-12-08')).toHaveFocus();
      resize(1280);
      expect(popup()).toHaveAttribute('data-layout', 'wide');
      expect(day('2026-12-08')).toHaveFocus();
      // The presets column becomes a row of chips: the focus goes to the day with the tab stop.
      act(() => list().focus());
      resize(700);
      expect(popup()).toHaveAttribute('data-layout', 'medium');
      expect(day('2026-12-08')).toHaveFocus();
      // Focus that has left the popup is not pulled back.
      act(() => start().focus());
      resize(390);
      expect(start()).toHaveFocus();
    });

    it('opens on the month of the start with the focus on it, else on today', () => {
      const titles = () =>
        Array.from(document.querySelectorAll('.flg-calendar-title')).map((t) => t.textContent);
      render(<DRP defaultValue={['2026-11-17', '2026-11-21']} />);
      fireEvent.click(button());
      expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
      expect(day('2026-11-17')).toHaveFocus();
      cleanup();
      render(<DRP />);
      fireEvent.click(button());
      expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
      expect(day('2026-11-14')).toHaveFocus();
      cleanup();
      // Opened from the end, the focus is on the end: the months move the least that shows it.
      render(<DRP defaultValue={['2026-11-17', '2027-01-05']} />);
      openFrom(end());
      expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
      expect(day('2027-01-05')).toHaveFocus();
      cleanup();
      // A range that `min` or `max` has since moved past is shown where it is, as with one month.
      render(<DRP defaultValue={['2026-10-03', '2026-10-08']} min="2026-11-01" />);
      fireEvent.click(button());
      expect(titles()).toEqual(['tháng 10 năm 2026', 'tháng 11 năm 2026']);
      expect(day('2026-10-03')).toHaveFocus();
      expect(rangeDates()).toEqual([
        '2026-10-03',
        '2026-10-04',
        '2026-10-05',
        '2026-10-06',
        '2026-10-07',
        '2026-10-08',
      ]);
      cleanup();
      render(<DRP defaultValue={['2027-01-03', '2027-01-08']} max="2026-11-30" />);
      fireEvent.click(button());
      expect(titles()).toEqual(['tháng 1 năm 2027', 'tháng 2 năm 2027']);
      expect(day('2027-01-03')).toHaveFocus();
    });

    it('opens from the end input with the start waiting, the focus on the end, and a press after the start ends the range', () => {
      const onValueChange = vi.fn();
      render(<DRP defaultValue={['2026-11-17', '2026-11-21']} onValueChange={onValueChange} />);
      expect(openFrom(end())).toBe(false);
      expect(isOpen()).toBe(true);
      expect(day('2026-11-21')).toHaveFocus();
      expect(nextEnd()).toBe('end');
      // The texts are the value's: the start that waits is the value's own.
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      press('2026-11-25');
      expect(onValueChange.mock.calls).toEqual([[['2026-11-17', '2026-11-25']]]);
      expect(isOpen()).toBe(false);
      expect(end()).toHaveFocus();
      expect(end()).toHaveValue('25/11/2026');
      openFrom(end());
      press('2026-11-10');
      expect(isOpen()).toBe(true);
      expect(start()).toHaveValue('10/11/2026');
      expect(end()).toHaveValue('');
      expect(nextEnd()).toBe('end');
      expect(onValueChange).toHaveBeenCalledTimes(1);
    });

    it('lets no start the rules now refuse wait when opened from the end input: the next press is a new start', () => {
      for (const rules of [
        { min: '2026-12-25' },
        { isDateUnavailable: (date: string) => date === '2026-12-24' },
      ]) {
        const onValueChange = vi.fn();
        render(
          <DRP
            {...rules}
            defaultValue={['2026-12-24', '2026-12-26']}
            onValueChange={onValueChange}
            startName="from"
            endName="to"
          />,
        );
        openFrom(end());
        expect(day('2026-12-26')).toHaveFocus();
        expect(nextEnd()).toBe('start');
        expect(day('2026-12-28')).not.toHaveAttribute('aria-disabled');
        press('2026-12-28');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(isOpen()).toBe(true);
        expect(start()).toHaveValue('28/12/2026');
        expect(hidden('from')).toHaveValue('2026-12-24');
        press('2026-12-30');
        expect(onValueChange.mock.calls).toEqual([[['2026-12-28', '2026-12-30']]]);
        cleanup();
      }
    });

    it('locks every day after a pressed start that the rules come to refuse while it waits', () => {
      const onValueChange = vi.fn();
      const { rerender } = render(<DRP onValueChange={onValueChange} />);
      fireEvent.click(button());
      press('2026-11-17');
      rerender(<DRP onValueChange={onValueChange} min="2026-11-18" />);
      expect(day('2026-11-20')).toHaveAttribute('aria-disabled', 'true');
      press('2026-11-20');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(true);
    });

    it('shows a pressed start in the start input and empties the end until the second press', () => {
      const onValueChange = vi.fn();
      render(<DRP defaultValue={['2026-11-03', '2026-11-05']} onValueChange={onValueChange} />);
      fireEvent.click(button());
      expect(nextEnd()).toBe('start');
      press('2026-11-17');
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('');
      expect(end()).toHaveAttribute('placeholder', 'dd/mm/yyyy');
      expect(nextEnd()).toBe('end');
      expect(onValueChange).not.toHaveBeenCalled();
      act(() => day('2026-11-17').focus());
      fireEvent.keyDown(day('2026-11-17'), { key: 'Escape' });
      expect(isOpen()).toBe(true);
      expect(start()).toHaveValue('03/11/2026');
      expect(end()).toHaveValue('05/11/2026');
      expect(nextEnd()).toBe('start');
    });

    it('takes two presses from the button, swapping them when the second is earlier, and closes with the focus on the start input', () => {
      const onValueChange = vi.fn();
      render(<DRP startName="from" endName="to" onValueChange={onValueChange} />);
      fireEvent.click(button());
      press('2026-11-21');
      expect(isOpen()).toBe(true);
      expect(onValueChange).not.toHaveBeenCalled();
      press('2026-11-17');
      expect(onValueChange.mock.calls).toEqual([[['2026-11-17', '2026-11-21']]]);
      expect(isOpen()).toBe(false);
      expect(start()).toHaveFocus();
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      expect(hidden('from')).toHaveValue('2026-11-17');
      expect(hidden('to')).toHaveValue('2026-11-21');
    });

    it('locks the days maxDays puts out of reach on both sides of a pressed start', () => {
      render(<DRP maxDays={14} />);
      fireEvent.click(button());
      for (const date of ['2026-11-03', '2026-12-01', '2026-11-04', '2026-11-30']) {
        expect(day(date)).not.toHaveAttribute('aria-disabled');
      }
      press('2026-11-17');
      expect(day('2026-11-03')).toHaveAttribute('aria-disabled', 'true');
      expect(day('2026-12-01')).toHaveAttribute('aria-disabled', 'true');
      expect(day('2026-11-04')).not.toHaveAttribute('aria-disabled');
      expect(day('2026-11-30')).not.toHaveAttribute('aria-disabled');
    });

    it('keeps the range when the same range is pressed again, and closes', () => {
      const onValueChange = vi.fn();
      render(<DRP defaultValue={['2026-11-17', '2026-11-21']} onValueChange={onValueChange} />);
      fireEvent.click(button());
      press('2026-11-17');
      press('2026-11-21');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(false);
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      expect(start()).toHaveFocus();
    });

    it('writes each end again, with no message, when a range is chosen beside text that stays', () => {
      const onValueChange = vi.fn();
      render(
        <DRP
          startName="from"
          endName="to"
          defaultValue={['2026-11-17', '2026-11-21']}
          presets={[{ label: 'From the 10th', value: ['2026-11-10', '2026-11-25'] }]}
          onValueChange={onValueChange}
        />,
      );
      type(end(), '40/11/2026');
      leave(end());
      expect(message()).toBe('Invalid date');
      fireEvent.click(button());
      press('2026-11-10');
      press('2026-11-21');
      expect(onValueChange.mock.calls).toEqual([[['2026-11-10', '2026-11-21']]]);
      // The end is 21 as before: its text is written again, with no message.
      expect(start()).toHaveValue('10/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      expect(message()).toBeNull();
      expect(end()).not.toHaveAttribute('aria-invalid');
      expect(end().validationMessage).toBe('');
      expect(hidden('to')).toHaveValue('2026-11-21');
      // Leaving says nothing about the range just chosen.
      leave(end());
      expect(message()).toBeNull();
      expect(onValueChange).toHaveBeenCalledTimes(1);
      // A preset that keeps the start.
      type(start(), '40/11/2026');
      leave(start());
      expect(message()).toBe('Invalid date');
      fireEvent.click(button());
      fireEvent.click(option('From the 10th'));
      expect(onValueChange).toHaveBeenLastCalledWith(['2026-11-10', '2026-11-25']);
      expect(start()).toHaveValue('10/11/2026');
      expect(end()).toHaveValue('25/11/2026');
      expect(message()).toBeNull();
      expect(start()).not.toHaveAttribute('aria-invalid');
      expect(start().validationMessage).toBe('');
    });

    it("writes the parent's range again, with no message, when it refuses a range chosen beside text that stays", async () => {
      const onValueChange = vi.fn();
      render(
        <DRP
          startName="from"
          endName="to"
          value={['2026-11-17', '2026-11-21']}
          presets={[{ label: 'To the 21st', value: ['2026-11-10', '2026-11-21'] }]}
          onValueChange={onValueChange}
        />,
      );
      const showsTheParentsRange = async () => {
        await aTaskLater();
        expect(start()).toHaveValue('17/11/2026');
        expect(end()).toHaveValue('21/11/2026');
        expect(hidden('from')).toHaveValue('2026-11-17');
        expect(hidden('to')).toHaveValue('2026-11-21');
        expect(message()).toBeNull();
        expect(start()).not.toHaveAttribute('aria-invalid');
        expect(end()).not.toHaveAttribute('aria-invalid');
        leave(end());
        expect(message()).toBeNull();
      };
      type(end(), '40/11/2026');
      leave(end());
      fireEvent.click(button());
      press('2026-11-10');
      press('2026-11-21');
      expect(onValueChange).toHaveBeenLastCalledWith(['2026-11-10', '2026-11-21']);
      await showsTheParentsRange();
      type(start(), '40/11/2026');
      leave(start());
      fireEvent.click(button());
      fireEvent.click(option('To the 21st'));
      expect(onValueChange).toHaveBeenCalledTimes(2);
      await showsTheParentsRange();
    });

    it('locks by length after a start from the value only, cut at the first holiday', () => {
      const holiday = (date: string) => date === '2026-11-24';
      render(
        <DRP
          maxDays={14}
          isDateUnavailable={holiday}
          defaultValue={['2026-11-17', '2026-11-21']}
        />,
      );
      openFrom(end());
      expect(day('2026-11-25')).toHaveAttribute('aria-disabled', 'true');
      expect(day('2026-11-23')).not.toHaveAttribute('aria-disabled');
      // Before the start nothing is locked by length: a press there starts a new range.
      expect(day('2026-11-02')).not.toHaveAttribute('aria-disabled');
      press('2026-11-02');
      expect(isOpen()).toBe(true);
      expect(start()).toHaveValue('02/11/2026');
      expect(end()).toHaveValue('');
      // That start locks both sides now.
      expect(day('2026-11-16')).toHaveAttribute('aria-disabled', 'true');
    });

    it('drops a pressed start, with no message, when the focus leaves the control from the popup', async () => {
      const onValueChange = vi.fn();
      render(
        <>
          <DRP defaultValue={['2026-11-03', '2026-11-05']} onValueChange={onValueChange} />
          <button type="button">Out</button>
        </>,
      );
      fireEvent.click(button());
      press('2026-11-17');
      act(() => day('2026-11-17').focus());
      act(() => screen.getByRole('button', { name: 'Out' }).focus());
      await aTaskLater();
      expect(isOpen()).toBe(false);
      expect(message()).toBeNull();
      expect(start()).toHaveValue('03/11/2026');
      expect(end()).toHaveValue('05/11/2026');
      expect(end()).not.toHaveAttribute('aria-invalid');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Out' })).toHaveFocus();
    });
  });

  describe('presets', () => {
    const selected = () =>
      options()
        .filter((o) => o.getAttribute('aria-selected') === 'true')
        .map((o) => o.textContent);
    const locked = () =>
      options()
        .filter((o) => o.getAttribute('aria-disabled') === 'true')
        .map((o) => o.textContent);
    const highlighted = () =>
      Array.from(popup().querySelectorAll('[data-highlighted]')).map((o) => o.textContent);

    it('computes the presets on opening, marks the one equal to the value and locks the ones the rules refuse', () => {
      render(<DRP presets={dateRangePresets()} defaultValue={['2026-11-01', '2026-11-30']} />);
      expect(popup().querySelector('[role="option"]')).toBeNull();
      fireEvent.click(button());
      expect(options().map((o) => o.textContent)).toEqual([
        'Today',
        'Yesterday',
        'Last 7 days',
        'Last 30 days',
        'This week',
        'This month',
        'Last month',
        'This quarter',
        'This year',
      ]);
      expect(selected()).toEqual(['This month']);
      expect(option('This month').querySelector('svg')).not.toBeNull();
      expect(option('This week').querySelector('svg')).toBeNull();
      for (const o of options()) {
        expect(o).toHaveClass('flg-menu-item', 'flg-date-range-preset');
      }
      expect(locked()).toEqual([]);
      cleanup();
      render(<DRP presets={dateRangePresets()} max="2026-11-20" />);
      fireEvent.click(button());
      expect(locked()).toEqual(['This month', 'This quarter', 'This year']);
      expect(option('This week')).not.toHaveAttribute('aria-disabled');
      cleanup();
      render(<DRP presets={dateRangePresets()} maxDays={7} />);
      fireEvent.click(button());
      expect(locked()).toContain('Last 30 days');
      expect(locked()).not.toContain('Last 7 days');
    });

    it('chooses a preset with a press, Enter or Space, and closes with the focus back', () => {
      const onValueChange = vi.fn();
      render(<DRP presets={dateRangePresets()} onValueChange={onValueChange} />);
      fireEvent.click(button());
      fireEvent.click(option('Last 7 days'));
      expect(onValueChange).toHaveBeenLastCalledWith(['2026-11-08', '2026-11-14']);
      expect(isOpen()).toBe(false);
      expect(start()).toHaveFocus();
      expect(start()).toHaveValue('08/11/2026');
      fireEvent.click(button());
      act(() => list().focus());
      fireEvent.keyDown(list(), { key: 'ArrowDown' });
      expect(fireEvent.keyDown(list(), { key: 'Enter' })).toBe(false);
      expect(onValueChange).toHaveBeenLastCalledWith(['2026-10-16', '2026-11-14']);
      expect(isOpen()).toBe(false);
      expect(start()).toHaveFocus();
      // Opened from the end input, the focus goes back there; Space chooses too.
      openFrom(end());
      act(() => list().focus());
      fireEvent.keyDown(list(), { key: 'ArrowDown' });
      expect(fireEvent.keyDown(list(), { key: ' ' })).toBe(false);
      expect(onValueChange).toHaveBeenLastCalledWith(['2026-11-09', '2026-11-15']);
      expect(isOpen()).toBe(false);
      expect(end()).toHaveFocus();
      // Enter with a modifier held is Enter.
      fireEvent.click(button());
      act(() => list().focus());
      fireEvent.keyDown(list(), { key: 'Home' });
      fireEvent.keyDown(list(), { key: 'Enter', ctrlKey: true });
      expect(onValueChange).toHaveBeenLastCalledWith(['2026-11-14', '2026-11-14']);
      expect(onValueChange).toHaveBeenCalledTimes(4);
    });

    it('does nothing on a locked preset or chip', () => {
      const onValueChange = vi.fn();
      render(<DRP presets={dateRangePresets()} max="2026-11-20" onValueChange={onValueChange} />);
      fireEvent.click(button());
      fireEvent.click(option('This month'));
      act(() => list().focus());
      fireEvent.keyDown(list(), { key: 'End' });
      expect(highlighted()).toEqual(['This year']);
      fireEvent.keyDown(list(), { key: 'Enter' });
      fireEvent.keyDown(list(), { key: ' ' });
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(true);
      cleanup();
      stubWidth(700);
      render(<DRP presets={dateRangePresets()} max="2026-11-20" onValueChange={onValueChange} />);
      fireEvent.click(button());
      expect(chip('This month')).toHaveAttribute('aria-disabled', 'true');
      expect(chip('This month')).not.toBeDisabled();
      fireEvent.click(chip('This month'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(true);
    });

    it('drops a pressed start on Esc in the presets too, and leaves the next Esc, or one beside a start from the value, to the popup', () => {
      const props = {
        presets: dateRangePresets(),
        defaultValue: ['2026-11-03', '2026-11-05'] as CalendarRange,
      };
      render(<DRP {...props} />);
      fireEvent.click(button());
      press('2026-11-17');
      expect(start()).toHaveValue('17/11/2026');
      act(() => list().focus());
      // Taken: the browser does not close the popup on it.
      expect(fireEvent.keyDown(list(), { key: 'Escape' })).toBe(false);
      expect(isOpen()).toBe(true);
      expect(start()).toHaveValue('03/11/2026');
      expect(end()).toHaveValue('05/11/2026');
      expect(nextEnd()).toBe('start');
      expect(fireEvent.keyDown(list(), { key: 'Escape' })).toBe(true);
      expect(fireEvent.keyDown(list(), { key: 'Escape', shiftKey: true })).toBe(true);
      cleanup();
      stubWidth(700);
      render(<DRP {...props} />);
      fireEvent.click(button());
      press('2026-11-17');
      act(() => chip('This month').focus());
      expect(fireEvent.keyDown(chip('This month'), { key: 'Escape' })).toBe(false);
      expect(start()).toHaveValue('03/11/2026');
      cleanup();
      stubWidth(1280);
      render(<DRP {...props} />);
      openFrom(end());
      act(() => list().focus());
      expect(fireEvent.keyDown(list(), { key: 'Escape' })).toBe(true);
      expect(nextEnd()).toBe('end');
    });

    it('does not call onValueChange for a preset equal to the value, and closes', () => {
      const onValueChange = vi.fn();
      render(
        <DRP
          presets={dateRangePresets()}
          defaultValue={['2026-11-01', '2026-11-30']}
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(button());
      fireEvent.click(option('This month'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(false);
      expect(start()).toHaveValue('01/11/2026');
      expect(end()).toHaveValue('30/11/2026');
    });

    it('moves the keyboard row with the arrows, Home and End, through locked presets, only while the list has the focus', () => {
      render(
        <DRP
          presets={dateRangePresets()}
          max="2026-11-20"
          defaultValue={['2026-11-08', '2026-11-14']}
        />,
      );
      fireEvent.click(button());
      expect(list()).toHaveAttribute('tabindex', '0');
      expect(list()).toHaveAttribute('aria-label', 'Presets');
      expect(highlighted()).toEqual([]);
      expect(list()).not.toHaveAttribute('aria-activedescendant');
      act(() => list().focus());
      // On the chosen preset first.
      expect(highlighted()).toEqual(['Last 7 days']);
      expect(list()).toHaveAttribute('aria-activedescendant', option('Last 7 days').id);
      const keyed = (key: string) => {
        expect(fireEvent.keyDown(list(), { key })).toBe(false);
        return highlighted();
      };
      expect(keyed('ArrowDown')).toEqual(['Last 30 days']);
      expect(keyed('ArrowDown')).toEqual(['This week']);
      expect(keyed('ArrowDown')).toEqual(['This month']);
      expect(option('This month')).toHaveAttribute('aria-disabled', 'true');
      expect(keyed('End')).toEqual(['This year']);
      expect(keyed('ArrowDown')).toEqual(['This year']);
      expect(keyed('Home')).toEqual(['Today']);
      expect(keyed('ArrowUp')).toEqual(['Today']);
      expect(list()).toHaveAttribute('aria-activedescendant', option('Today').id);
      act(() => list().blur());
      expect(highlighted()).toEqual([]);
      expect(list()).not.toHaveAttribute('aria-activedescendant');
      // Without a chosen preset, on the first.
      cleanup();
      render(<DRP presets={dateRangePresets()} />);
      fireEvent.click(button());
      act(() => list().focus());
      expect(highlighted()).toEqual(['Today']);
    });

    it('shows the presets as chips at 700px, the chosen one pressed, and a press applies it', () => {
      stubWidth(700);
      const onValueChange = vi.fn();
      render(
        <DRP
          presets={dateRangePresets()}
          defaultValue={['2026-11-01', '2026-11-30']}
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(button());
      const row = within(popup()).getByRole('group', { name: 'Presets', hidden: true });
      const chips = within(row).getAllByRole('button', { hidden: true });
      expect(chips).toHaveLength(9);
      for (const c of chips) {
        expect(c).toHaveClass('flg-date-range-chip');
        expect(c).toHaveAttribute('type', 'button');
      }
      expect(chips.filter((c) => c.getAttribute('aria-pressed') === 'true')).toEqual([
        chip('This month'),
      ]);
      expect(chip('This month').querySelector('svg')).not.toBeNull();
      expect(chip('Today')).toHaveAttribute('aria-pressed', 'false');
      expect(chip('Today').querySelector('svg')).toBeNull();
      // Nothing to scroll in jsdom: both ends of the row are reached.
      expect(row).toHaveAttribute('data-at-start');
      expect(row).toHaveAttribute('data-at-end');
      fireEvent.click(chip('Today'));
      expect(onValueChange).toHaveBeenCalledWith(['2026-11-14', '2026-11-14']);
      expect(isOpen()).toBe(false);
      expect(start()).toHaveFocus();
    });

    it('leaves out a preset that is no range, with a warning', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <DRP
          presets={[
            { label: 'Backwards', value: ['2026-11-21', '2026-11-17'] },
            {
              label: 'Throws',
              value: () => {
                throw new Error('no');
              },
            },
            { label: 'Week', value: ['2026-11-16', '2026-11-22'] },
          ]}
        />,
      );
      expect(warn).not.toHaveBeenCalled();
      fireEvent.click(button());
      expect(options().map((o) => o.textContent)).toEqual(['Week']);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateRangePicker> a preset's value is not two dates written YYYY-MM-DD, the first not after the second; it is left out.`,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateRangePicker> a preset's value function threw; it is left out.`,
      );
    });

    it('leaves out an entry that is not a preset, a null among them, with one warning', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const presets = [null, ...dateRangePresets(), { value: ['2026-11-16', '2026-11-22'] }];
      render(<DRP presets={presets as never} />);
      expect(warn).not.toHaveBeenCalled();
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      expect(options().map((o) => o.textContent)).toEqual(
        dateRangePresets().map((preset) => preset.label),
      );
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        `${WARN_PREFIX} <DateRangePicker> presets has an entry that is not a preset ({ label, value }); it is left out.`,
      );
    });

    it('reads the presets once per opening, and calls Intl for nothing while the pointer moves', () => {
      const read = vi.fn((): CalendarRange => ['2026-11-01', '2026-11-02']);
      render(<DRP presets={[{ label: 'Two days', value: read }]} />);
      expect(read).not.toHaveBeenCalled();
      fireEvent.click(button());
      expect(read).toHaveBeenCalledTimes(1);
      expect(read).toHaveBeenCalledWith('2026-11-14', { weekStartsOn: 1 });
      press('2026-11-17');
      // `format` is a getter that hands out the bound function: every date formatted reads it.
      const formats = vi.spyOn(
        Intl.DateTimeFormat.prototype as unknown as { format: unknown },
        'format',
        'get',
      );
      const parts = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
      for (const date of nov(18, 27)) fireEvent.mouseEnter(day(date));
      expect(formats.mock.calls.length + parts.mock.calls.length).toBe(0);
      expect(read).toHaveBeenCalledTimes(1);
      // Closed and opened again: read again, for the today of that opening.
      fireEvent.click(button());
      fireEvent.click(button());
      expect(read).toHaveBeenCalledTimes(2);
    });
  });

  describe('form and Field', () => {
    it('submits both dates under startName and endName, and form goes on all four inputs', () => {
      const { container } = render(
        <>
          <form id="leave-form" />
          <DRP
            form="leave-form"
            startName="from"
            endName="to"
            defaultValue={['2026-11-17', '2026-11-21']}
          />
        </>,
      );
      const form = container.querySelector('form')!;
      for (const input of [start(), end(), hidden('from'), hidden('to')]) {
        expect(input.form).toBe(form);
      }
      expect(start()).not.toHaveAttribute('name');
      expect(end()).not.toHaveAttribute('name');
      const data = new FormData(form);
      expect(data.get('from')).toBe('2026-11-17');
      expect(data.get('to')).toBe('2026-11-21');
      fireEvent.click(button());
      press('2026-11-02');
      press('2026-11-04');
      expect(new FormData(form).get('from')).toBe('2026-11-02');
      expect(new FormData(form).get('to')).toBe('2026-11-04');
    });

    it('resets to defaultValue, drops messages and a pressed start, and closes', async () => {
      const { container } = render(
        <form>
          <DRP startName="from" endName="to" defaultValue={['2026-11-17', '2026-11-21']} />
        </form>,
      );
      type(end(), '25/11/2026');
      leave(end());
      expect(hidden('to')).toHaveValue('2026-11-25');
      type(start(), 'abc');
      leave(start());
      expect(message()).toBe('Invalid date');
      fireEvent.click(button());
      press('2026-11-10');
      expect(start()).toHaveValue('10/11/2026');
      act(() => container.querySelector('form')!.reset());
      await aTaskLater();
      expect(isOpen()).toBe(false);
      expect(message()).toBeNull();
      expect(start()).not.toHaveAttribute('aria-invalid');
      expect(start().validationMessage).toBe('');
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      expect(hidden('from')).toHaveValue('2026-11-17');
      expect(hidden('to')).toHaveValue('2026-11-21');
      // No start waits any more: the next opening starts afresh.
      fireEvent.click(button());
      expect(nextEnd()).toBe('start');
      expect(document.querySelectorAll('[data-preview]')).toHaveLength(0);
    });

    it('disables both inputs, the button and both hidden inputs', () => {
      const { container } = render(
        <form>
          <DRP disabled startName="from" endName="to" defaultValue={['2026-11-17', '2026-11-21']} />
        </form>,
      );
      for (const control of [start(), end(), button(), hidden('from'), hidden('to')]) {
        expect(control).toBeDisabled();
      }
      expect(root()).toHaveAttribute('data-disabled');
      expect(root().querySelector('.flg-input')).toHaveAttribute('data-disabled');
      const data = new FormData(container.querySelector('form')!);
      expect(data.get('from')).toBeNull();
      expect(data.get('to')).toBeNull();
      fireEvent.click(button());
      expect(isOpen()).toBe(false);
    });

    it('takes label, description, required and disabled from a Field, and gives it one message', () => {
      render(
        <Field label="Nghỉ phép" description="Hai ngày, dd/mm/yyyy." required>
          <DateRangePicker locale="vi-VN" today="2026-11-14" />
        </Field>,
      );
      expect(screen.getByRole('textbox', { name: 'Nghỉ phép Start date' })).toBe(start());
      const description = screen.getByText('Hai ngày, dd/mm/yyyy.');
      for (const input of [start(), end()]) {
        expect(input).toBeRequired();
        expect(input.getAttribute('aria-describedby')!.split(' ')).toContain(description.id);
      }
      type(start(), 'abc');
      leave(start());
      const errors = document.querySelectorAll('.flg-field-error');
      expect(errors).toHaveLength(1);
      expect(errors[0]).toHaveTextContent('Invalid date');
      expect(root().contains(errors[0]!)).toBe(false);
      expect(start()).toHaveAttribute('aria-invalid', 'true');
      expect(end()).not.toHaveAttribute('aria-invalid');
      expect(start().getAttribute('aria-describedby')!.split(' ')).toContain(errors[0]!.id);
      cleanup();
      render(
        <Field label="Nghỉ phép" disabled>
          <DateRangePicker startName="from" endName="to" />
        </Field>,
      );
      for (const control of [start(), end(), button(), hidden('from'), hidden('to')]) {
        expect(control).toBeDisabled();
      }
    });

    it('opens nothing while read-only; a press in a popup open while read-only changes nothing', () => {
      const onValueChange = vi.fn();
      render(<DRP readOnly defaultValue={['2026-11-17', '2026-11-21']} />);
      expect(button()).toHaveAttribute('aria-disabled', 'true');
      expect(button()).not.toBeDisabled();
      expect(start()).toHaveAttribute('readonly');
      expect(end()).toHaveAttribute('readonly');
      fireEvent.click(button());
      expect(isOpen()).toBe(false);
      expect(openFrom(end())).toBe(false);
      expect(isOpen()).toBe(false);
      expect(fireEvent.keyDown(start(), { key: 'Enter' })).toBe(true);
      cleanup();
      render(
        <DRP
          readOnly
          defaultOpen
          presets={dateRangePresets()}
          defaultValue={['2026-11-17', '2026-11-21']}
          onValueChange={onValueChange}
        />,
      );
      press('2026-11-10');
      expect(start()).toHaveValue('17/11/2026');
      press('2026-11-12');
      fireEvent.click(option('Today'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(true);
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
    });

    it('asks a controlling parent instead of opening, and keeps no start or bar from the refused opening', () => {
      const onOpenChange = vi.fn();
      const onValueChange = vi.fn();
      const props = {
        defaultValue: ['2026-11-17', '2026-11-21'] as CalendarRange,
        onOpenChange,
        onValueChange,
      };
      const { rerender } = render(<DRP open={false} {...props} />);
      openFrom(end());
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(popup().querySelector('.flg-calendar')).toBeNull();
      rerender(<DRP open {...props} />);
      // As if opened from the button: the start of the value does not wait, the bar is on the start
      // input and the focus on the start.
      expect(nextEnd()).toBe('start');
      expect(day('2026-11-17')).toHaveFocus();
      // A press after the start starts a range instead of ending one.
      press('2026-11-25');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(start()).toHaveValue('25/11/2026');
      expect(end()).toHaveValue('');
      press('2026-11-10');
      expect(onValueChange).toHaveBeenCalledWith(['2026-11-10', '2026-11-25']);
    });
  });

  describe('dev warnings', () => {
    it('ignores a value or defaultValue that is no range, or one whose start is after its end', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<DRP defaultValue={['2026-11-21', '2026-11-17']} />);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateRangePicker> defaultValue is not two dates written YYYY-MM-DD, the first not after the second; it is ignored.`,
      );
      expect(start()).toHaveValue('');
      expect(end()).toHaveValue('');
      cleanup();
      render(
        <DRP value={['2026-11-17', '17/11/2026'] as CalendarRange} onValueChange={() => {}} />,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateRangePicker> value is not two dates written YYYY-MM-DD, the first not after the second; it is ignored.`,
      );
      expect(start()).toHaveValue('');
      expect(end()).toHaveValue('');
    });

    it('ignores min after max, and a bad today', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const onValueChange = vi.fn();
      render(
        <DRP min="2026-12-01" max="2026-11-01" today="hôm nay" onValueChange={onValueChange} />,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} DateRangePicker: min (2026-12-01) is after max (2026-11-01); both are ignored.`,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} DateRangePicker: today "hôm nay" is not a date written YYYY-MM-DD; it is ignored.`,
      );
      type(start(), '01/10/2026');
      tab(start(), end());
      type(end(), '05/10/2026');
      leave(end());
      expect(onValueChange).toHaveBeenCalledWith(['2026-10-01', '2026-10-05']);
    });

    it('ignores bad minDays and maxDays', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const onValueChange = vi.fn();
      render(<DRP minDays={0} maxDays={2.5} onValueChange={onValueChange} />);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateRangePicker> minDays is a whole number from 1; it is ignored.`,
      );
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateRangePicker> maxDays is a whole number from 1; it is ignored.`,
      );
      cleanup();
      render(<DRP minDays={5} maxDays={3} onValueChange={onValueChange} />);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} <DateRangePicker> minDays is more than maxDays; both are ignored.`,
      );
      expect(warn).toHaveBeenCalledTimes(3);
      type(start(), '17/11/2026');
      tab(start(), end());
      type(end(), '17/11/2026');
      leave(end());
      expect(onValueChange).toHaveBeenCalledWith(['2026-11-17', '2026-11-17']);
    });
  });

  it("keeps the parent's range when it refuses a second press, a preset or a typed range", async () => {
    const onValueChange = vi.fn();
    render(
      <form>
        <DRP
          startName="from"
          endName="to"
          value={['2026-11-17', '2026-11-21']}
          onValueChange={onValueChange}
          presets={dateRangePresets()}
        />
      </form>,
    );
    const keepsTheParentsRange = async () => {
      await aTaskLater();
      expect(isOpen()).toBe(false);
      expect(start()).toHaveValue('17/11/2026');
      expect(end()).toHaveValue('21/11/2026');
      expect(hidden('from')).toHaveValue('2026-11-17');
      expect(hidden('to')).toHaveValue('2026-11-21');
      expect(message()).toBeNull();
      // The next opening starts from the parent's range, with no start left waiting.
      fireEvent.click(button());
      expect(document.querySelectorAll('[data-preview]')).toHaveLength(0);
      expect(rangeDates()).toEqual(nov(17, 21));
      expect(nextEnd()).toBe('start');
      fireEvent.click(button());
    };
    fireEvent.click(button());
    press('2026-11-10');
    press('2026-11-12');
    expect(onValueChange).toHaveBeenLastCalledWith(['2026-11-10', '2026-11-12']);
    await keepsTheParentsRange();
    fireEvent.click(button());
    fireEvent.click(option('This month'));
    expect(onValueChange).toHaveBeenLastCalledWith(['2026-11-01', '2026-11-30']);
    await keepsTheParentsRange();
    type(end(), '25/11/2026');
    leave(end());
    expect(onValueChange).toHaveBeenLastCalledWith(['2026-11-17', '2026-11-25']);
    await keepsTheParentsRange();
    expect(onValueChange).toHaveBeenCalledTimes(3);
  });
});
