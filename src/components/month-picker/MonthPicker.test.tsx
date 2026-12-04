import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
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
import { Field } from '../field/Field';
import { MonthPicker } from './MonthPicker';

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

const input = () => screen.getByRole<HTMLInputElement>('textbox');
const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Choose month' });
const hidden = () => document.querySelector<HTMLInputElement>('input[type="hidden"]')!;
const root = () => document.querySelector<HTMLElement>('.flg-date-picker')!;
const popup = () => document.querySelector<HTMLElement>('.flg-date-picker-popup')!;
const cell = (month: string) =>
  document.querySelector<HTMLElement>(`button[data-month="${month}"]`)!;
const cells = () => Array.from(document.querySelectorAll<HTMLElement>('button[data-month]'));
const title = () => document.querySelector('.flg-calendar-title')?.textContent ?? null;
const tabStops = () =>
  Array.from(document.querySelectorAll<HTMLElement>('button[data-month][tabindex="0"]')).map(
    (month) => month.dataset.month,
  );
// jsdom has no Popover API, and takes the popup for hidden: its buttons are found by name anyway.
const yearButton = (name: 'Previous year' | 'Next year') =>
  within(popup()).getByRole('button', { name, hidden: true });
const isOpen = () => button().getAttribute('aria-expanded') === 'true';
const message = () => document.querySelector('.flg-field-error')?.textContent ?? null;
const type = (text: string) => fireEvent.change(input(), { target: { value: text } });
const key = (name: string, init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(input(), { key: name, ...init });
/** A key on the month that has the focus; true when it went through, false when it was taken. */
const gridKey = (name: string, init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(document.activeElement!, { key: name, ...init });
// The input has the focus before it is left, as in a browser; a blur of an input without it does nothing.
const leave = () =>
  act(() => {
    input().focus();
    input().blur();
  });
const aTaskLater = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
/** The browser closes a `popover="auto"` on Esc and says so with these two events. */
const closeOnEsc = () => {
  const closed = (name: string) => {
    const event = new Event(name);
    Object.assign(event, { newState: 'closed', oldState: 'open' });
    popup().dispatchEvent(event);
  };
  act(() => {
    closed('beforetoggle');
    closed('toggle');
  });
};
const months = (year: number) =>
  Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);

/** A MonthPicker for a pay period, in Vietnamese, on a fixed "today" (M1). */
function MP(props: Partial<ComponentProps<typeof MonthPicker>>) {
  return <MonthPicker aria-label="Kỳ lương" locale="vi-VN" today="2026-11-14" {...props} />;
}

describe('MonthPicker', () => {
  beforeEach(() => {
    resetDevWarnings();
    // jsdom's document has no focus once the input is blurred, which would read as a window switch.
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('markup', () => {
    it('renders the text on the server and the hidden month, with no grid', () => {
      const html = renderToString(<MP defaultValue="2026-10" name="period" />);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const text = doc.querySelector<HTMLInputElement>('input[type="text"]')!;
      expect(text.value).toBe('10/2026');
      expect(text.placeholder).toBe('mm/yyyy');
      const period = doc.querySelector<HTMLInputElement>('input[type="hidden"][name="period"]');
      expect(period?.value).toBe('2026-10');
      expect(doc.querySelector('.flg-month-grid')).toBeNull();
    });

    it('hydrates with no warning', async () => {
      const element = <MP defaultValue="2026-10" name="period" />;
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
      expect(input()).toHaveValue('10/2026');
      expect(hidden()).toHaveValue('2026-10');
      expect(error).not.toHaveBeenCalled();
    });

    it('is the frame of a DatePicker with a month popup', () => {
      render(<MP name="period" className="mine" />);
      expect(root()).toHaveClass('flg-date-picker', 'flg-month-picker', 'mine');
      expect(root()).toHaveAttribute('data-size', 'md');
      expect(Array.from(root().querySelector('.flg-input')!.children)).toEqual([input(), button()]);
      expect(button()).toHaveAttribute('aria-haspopup', 'dialog');
      expect(button()).toHaveAttribute('aria-controls', popup().id);
      expect(button().querySelector('svg rect')).not.toBeNull();
      expect(popup()).toHaveAttribute('role', 'dialog');
      expect(popup()).toHaveAttribute('aria-label', 'Choose month');
      expect(popup()).toHaveClass('flg-surface', 'flg-date-picker-popup');
      expect(popup().children).toHaveLength(0);

      fireEvent.click(button());
      expect(popup().children).toHaveLength(1);
      const calendar = popup().firstElementChild!;
      expect(calendar).toHaveClass('flg-calendar', 'flg-month-calendar');
      const [header, grid] = Array.from(calendar.children);
      expect(header).toHaveClass('flg-calendar-header');
      const [heading, previous, next] = Array.from(header!.children);
      expect(heading).toHaveClass('flg-calendar-title');
      expect(heading).toHaveAttribute('aria-live', 'polite');
      expect(previous).toBe(yearButton('Previous year'));
      expect(next).toBe(yearButton('Next year'));
      expect(grid!.tagName).toBe('TABLE');
      expect(grid).toHaveAttribute('role', 'grid');
      expect(grid).toHaveClass('flg-calendar-grid', 'flg-month-grid');
      expect(grid).toHaveAttribute('aria-labelledby', heading!.id);
      expect(grid!.querySelector('thead')).toBeNull();
      const rows = Array.from(grid!.querySelectorAll('tbody > tr'));
      expect(rows).toHaveLength(4);
      for (const row of rows) {
        expect(row.children).toHaveLength(3);
        for (const td of Array.from(row.children)) {
          expect(td).toHaveAttribute('role', 'gridcell');
          expect(td).toHaveClass('flg-calendar-cell');
          const month = td.firstElementChild!;
          expect(month.tagName).toBe('BUTTON');
          expect(month).toHaveAttribute('type', 'button');
          expect(month).toHaveClass('flg-calendar-day');
        }
      }
      expect(cells().map((month) => month.dataset.month)).toEqual(months(2026));
    });

    it('takes every word from labels', () => {
      render(
        <MP
          labels={{
            openPicker: 'Chọn kỳ',
            dialog: 'Chọn tháng',
            previousYear: 'Năm trước',
            nextYear: 'Năm sau',
            invalidMonth: 'Tháng không hợp lệ',
          }}
        />,
      );
      expect(popup()).toHaveAttribute('aria-label', 'Chọn tháng');
      fireEvent.click(screen.getByRole('button', { name: 'Chọn kỳ' }));
      const inPopup = within(popup());
      expect(inPopup.getByRole('button', { name: 'Năm trước', hidden: true })).toBeTruthy();
      expect(inPopup.getByRole('button', { name: 'Năm sau', hidden: true })).toBeTruthy();
      type('13/2026');
      leave();
      expect(message()).toBe('Tháng không hợp lệ');
    });
  });

  describe('the popup', () => {
    it('opens on the year of the value with the focus on its month', () => {
      render(<MP defaultValue="2026-10" max="2026-11" />);
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      expect(title()).toBe('2026');
      expect(cells().map((month) => month.textContent)).toEqual(
        Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`),
      );
      expect(cell('2026-09')).toHaveAttribute('aria-label', 'tháng 9 năm 2026');
      expect(cell('2026-10')).toHaveFocus();
      expect(tabStops()).toEqual(['2026-10']);
      // The month of the value is the only one chosen.
      const chosen = cell('2026-10').closest('td');
      expect(Array.from(document.querySelectorAll('td[aria-selected]'))).toEqual([chosen]);
      expect(chosen).toHaveAttribute('aria-selected', 'true');
      expect(Array.from(document.querySelectorAll('td[data-chosen]'))).toEqual([chosen]);
      // The month of today is the current one.
      expect(Array.from(document.querySelectorAll('[data-today]'))).toEqual([cell('2026-11')]);
      expect(cell('2026-11')).toHaveAttribute('aria-current', 'date');
      expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
      // After max: December, and the whole of next year.
      expect(cell('2026-12')).toHaveAttribute('aria-disabled', 'true');
      expect(cells().filter((month) => month.hasAttribute('aria-disabled'))).toEqual([
        cell('2026-12'),
      ]);
      expect(yearButton('Next year')).toHaveAttribute('aria-disabled', 'true');
      expect(yearButton('Previous year')).not.toHaveAttribute('aria-disabled');
    });

    it('opens on this year without a value, the focus on the current month, clamped into min and max', () => {
      render(<MP />);
      fireEvent.click(button());
      expect(title()).toBe('2026');
      expect(cell('2026-11')).toHaveFocus();
      cleanup();
      render(<MP max="2026-06" />);
      fireEvent.click(button());
      expect(title()).toBe('2026');
      expect(cell('2026-06')).toHaveFocus();
      cleanup();
      render(<MP min="2027-03" />);
      fireEvent.click(button());
      expect(title()).toBe('2027');
      expect(cell('2027-03')).toHaveFocus();
      expect(tabStops()).toEqual(['2027-03']);
      expect(yearButton('Previous year')).toHaveAttribute('aria-disabled', 'true');
    });

    it('opens on the year of a value outside min and max with the focus on it, and the year buttons lead back', () => {
      render(<MP value="2027-01" max="2026-11" />);
      fireEvent.click(button());
      expect(title()).toBe('2027');
      expect(cell('2027-01')).toHaveFocus();
      expect(tabStops()).toEqual(['2027-01']);
      expect(cell('2027-01').closest('td')).toHaveAttribute('aria-selected', 'true');
      expect(cells().filter((month) => !month.hasAttribute('aria-disabled'))).toEqual([]);
      expect(yearButton('Next year')).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(yearButton('Previous year'));
      expect(title()).toBe('2026');
      expect(tabStops()).toEqual(['2026-11']);
      cleanup();
      // Years before min: each one shown has a tab stop, on January.
      render(<MP value="2020-05" min="2026-03" />);
      fireEvent.click(button());
      expect(title()).toBe('2020');
      expect(cell('2020-05')).toHaveFocus();
      expect(yearButton('Previous year')).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(yearButton('Next year'));
      expect(title()).toBe('2021');
      expect(tabStops()).toEqual(['2021-01']);
    });

    it('opens on the month of the clock without today, read as it opens', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2027, 2, 9, 12));
      render(<MonthPicker aria-label="Kỳ lương" locale="vi-VN" />);
      fireEvent.click(button());
      expect(title()).toBe('2027');
      expect(cell('2027-03')).toHaveFocus();
      expect(cell('2027-03')).toHaveAttribute('aria-current', 'date');
    });

    it('moves the focus with every key of the table, across years, and stops at min and max', () => {
      render(<MP defaultValue="2026-10" />);
      fireEvent.click(button());
      expect(cell('2026-10')).toHaveFocus();
      // Each key is the grid's: the page must not scroll.
      expect(gridKey('ArrowLeft')).toBe(false);
      expect(cell('2026-09')).toHaveFocus();
      gridKey('ArrowRight');
      gridKey('ArrowRight');
      expect(cell('2026-11')).toHaveFocus();
      gridKey('ArrowUp');
      expect(cell('2026-08')).toHaveFocus();
      gridKey('ArrowDown');
      expect(cell('2026-11')).toHaveFocus();
      // Home and End: the first and last month of the row of three.
      gridKey('Home');
      expect(cell('2026-10')).toHaveFocus();
      gridKey('End');
      expect(cell('2026-12')).toHaveFocus();
      expect(tabStops()).toEqual(['2026-12']);
      expect(gridKey('PageUp')).toBe(false);
      expect(title()).toBe('2025');
      expect(cell('2025-12')).toHaveFocus();
      gridKey('PageDown');
      expect(title()).toBe('2026');
      expect(cell('2026-12')).toHaveFocus();
      gridKey('ArrowRight');
      expect(title()).toBe('2027');
      expect(cell('2027-01')).toHaveFocus();
      expect(tabStops()).toEqual(['2027-01']);
      gridKey('ArrowUp');
      expect(title()).toBe('2026');
      expect(cell('2026-10')).toHaveFocus();
      // A key with Alt, Ctrl or Meta belongs to the browser; Enter and Space are the button's click.
      for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
        expect(gridKey('ArrowLeft', init)).toBe(true);
      }
      expect(gridKey('Enter')).toBe(true);
      expect(gridKey(' ')).toBe(true);
      expect(cell('2026-10')).toHaveFocus();
      cleanup();

      render(<MP defaultValue="2026-03" min="2026-03" max="2026-12" />);
      fireEvent.click(button());
      expect(cell('2026-03')).toHaveFocus();
      expect(gridKey('ArrowLeft')).toBe(false);
      expect(cell('2026-03')).toHaveFocus();
      gridKey('PageUp');
      gridKey('Home');
      expect(cell('2026-03')).toHaveFocus();
      gridKey('PageDown');
      expect(title()).toBe('2026');
      expect(cell('2026-12')).toHaveFocus();
      gridKey('ArrowRight');
      gridKey('ArrowDown');
      expect(cell('2026-12')).toHaveFocus();
      cleanup();

      // With no min or max, the first and the last month there is.
      render(<MP defaultValue="9999-11" />);
      fireEvent.click(button());
      gridKey('PageDown');
      expect(cell('9999-12')).toHaveFocus();
      expect(yearButton('Next year')).toHaveAttribute('aria-disabled', 'true');
      cleanup();
      render(<MP defaultValue="0001-02" />);
      fireEvent.click(button());
      gridKey('ArrowUp');
      expect(cell('0001-01')).toHaveFocus();
      expect(yearButton('Previous year')).toHaveAttribute('aria-disabled', 'true');
    });

    it('changes the year with its buttons, the tab stop on January when nothing is marked there', () => {
      render(<MP defaultValue="2026-10" min="2025-03" />);
      fireEvent.click(button());
      fireEvent.click(yearButton('Next year'));
      expect(title()).toBe('2027');
      expect(tabStops()).toEqual(['2027-01']);
      expect(cell('2027-01').closest('td')).not.toHaveAttribute('aria-selected');
      fireEvent.click(yearButton('Previous year'));
      expect(title()).toBe('2026');
      expect(tabStops()).toEqual(['2026-10']);
      fireEvent.click(yearButton('Previous year'));
      expect(title()).toBe('2025');
      // January is before min: the tab stop is on the first month that can be chosen.
      expect(tabStops()).toEqual(['2025-03']);
      // The whole of 2024 is before min.
      expect(yearButton('Previous year')).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(yearButton('Previous year'));
      expect(title()).toBe('2025');
      // A year button chooses nothing and leaves the popup open.
      expect(isOpen()).toBe(true);
      expect(hidden()).toHaveValue('2026-10');
      cleanup();

      render(<MP />);
      fireEvent.click(button());
      fireEvent.click(yearButton('Previous year'));
      expect(title()).toBe('2025');
      expect(tabStops()).toEqual(['2025-01']);
    });

    it('chooses a month with a press, Enter or Space, closes and puts the focus in the input', () => {
      const onValueChange = vi.fn();
      render(<MP name="period" onValueChange={onValueChange} />);
      fireEvent.click(button());
      fireEvent.click(cell('2026-03'));
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith('2026-03');
      expect(input()).toHaveValue('03/2026');
      expect(hidden()).toHaveValue('2026-03');
      expect(isOpen()).toBe(false);
      expect(popup().querySelector('.flg-month-grid')).toBeNull();
      expect(input()).toHaveFocus();

      fireEvent.click(button());
      expect(cell('2026-03')).toHaveFocus();
      gridKey('ArrowRight');
      // The browser turns Enter on a button into a click.
      expect(gridKey('Enter')).toBe(true);
      fireEvent.click(cell('2026-04'));
      expect(onValueChange).toHaveBeenLastCalledWith('2026-04');
      expect(isOpen()).toBe(false);
      expect(input()).toHaveFocus();

      key('ArrowDown', { altKey: true });
      expect(cell('2026-04')).toHaveFocus();
      gridKey('PageDown');
      // And Space too.
      expect(gridKey(' ')).toBe(true);
      fireEvent.click(cell('2027-04'));
      expect(onValueChange).toHaveBeenLastCalledWith('2027-04');
      expect(input()).toHaveValue('04/2027');
      expect(isOpen()).toBe(false);
      expect(input()).toHaveFocus();
    });

    it('keeps the value when its month is pressed again, and closes', () => {
      const onValueChange = vi.fn();
      render(<MP defaultValue="2026-10" onValueChange={onValueChange} />);
      fireEvent.click(button());
      fireEvent.click(cell('2026-10'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(false);
      expect(input()).toHaveValue('10/2026');
      expect(input()).toHaveFocus();
    });

    it('does not choose a month that cannot be chosen, and stays open', () => {
      const onValueChange = vi.fn();
      render(
        <MP
          min="2026-03"
          isMonthUnavailable={(month) => month === '2026-09'}
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(button());
      expect(cell('2026-02')).toHaveAttribute('aria-disabled', 'true');
      expect(cell('2026-09')).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(cell('2026-02'));
      fireEvent.click(cell('2026-09'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(true);
    });
  });

  describe('typing', () => {
    it('reads a month typed in the locale and writes it back', () => {
      const onValueChange = vi.fn();
      render(<MP onValueChange={onValueChange} />);
      type('11/2026');
      leave();
      expect(onValueChange).toHaveBeenLastCalledWith('2026-11');
      expect(input()).toHaveValue('11/2026');
      expect(hidden()).toHaveValue('2026-11');
      type('1/26');
      leave();
      expect(onValueChange).toHaveBeenLastCalledWith('2026-01');
      expect(input()).toHaveValue('01/2026');
      cleanup();

      render(<MP locale="sv-SE" />);
      expect(input()).toHaveAttribute('placeholder', 'yyyy-mm');
      type('2026-11');
      leave();
      expect(hidden()).toHaveValue('2026-11');
      expect(input()).toHaveValue('2026-11');
      cleanup();

      render(<MP locale="de-DE" />);
      expect(input()).toHaveAttribute('placeholder', 'mm.yyyy');
      type('11.2026');
      leave();
      expect(hidden()).toHaveValue('2026-11');
      expect(input()).toHaveValue('11.2026');
    });

    it('says Invalid month and This month is not available, keeping text and value', () => {
      const onValueChange = vi.fn();
      render(
        <MP
          defaultValue="2026-10"
          max="2026-11"
          isMonthUnavailable={(month) => month === '2026-09'}
          onValueChange={onValueChange}
        />,
      );
      type('13/2026');
      leave();
      expect(message()).toBe('Invalid month');
      expect(input()).toHaveValue('13/2026');
      expect(input()).toHaveAttribute('aria-invalid', 'true');
      expect(hidden()).toHaveValue('2026-10');
      type('12/2026');
      leave();
      expect(message()).toBe('This month is not available');
      expect(input()).toHaveValue('12/2026');
      type('09/2026');
      leave();
      expect(message()).toBe('This month is not available');
      expect(hidden()).toHaveValue('2026-10');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('commits on Ctrl+Enter in a form and submits the month', async () => {
      // The parent refuses the value, so nothing renders it: what the form gets was written on the
      // keydown itself, as Firefox submits right after it, Ctrl held or not.
      const onValueChange = vi.fn();
      const submitted: unknown[] = [];
      render(
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitted.push(new FormData(event.currentTarget).get('period'));
          }}
        >
          <MP name="period" value={null} onValueChange={onValueChange} />
        </form>,
      );
      type('11/2026');
      expect(key('Enter', { ctrlKey: true })).toBe(true);
      expect(onValueChange).toHaveBeenCalledWith('2026-11');
      expect(hidden()).toHaveValue('2026-11');
      input().form!.requestSubmit();
      expect(submitted).toEqual(['2026-11']);
      await aTaskLater();
      expect(hidden()).toHaveValue('');
    });

    it('keeps a month outside min and max as it is, and changes it only for a month that can be chosen', () => {
      // A pay period from the backend that is now after max (RF3).
      const onValueChange = vi.fn();
      render(<MP name="period" value="2026-12" max="2026-11" onValueChange={onValueChange} />);
      expect(input()).toHaveValue('12/2026');
      leave();
      expect(key('Enter')).toBe(true);
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      closeOnEsc();
      expect(isOpen()).toBe(false);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(message()).toBeNull();
      expect(input().validationMessage).toBe('');
      expect(input()).toHaveValue('12/2026');
      expect(hidden()).toHaveValue('2026-12');

      fireEvent.click(button());
      expect(cell('2026-12')).toHaveAttribute('aria-disabled', 'true');
      expect(cell('2026-12').closest('td')).toHaveAttribute('aria-selected', 'true');
      expect(cell('2026-12').closest('td')).toHaveAttribute('data-chosen');
      fireEvent.click(cell('2026-12'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(isOpen()).toBe(true);
      expect(message()).toBeNull();
      fireEvent.click(cell('2026-10'));
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith('2026-10');
      expect(isOpen()).toBe(false);
    });
  });

  describe('form and Field', () => {
    it("submits YYYY-MM, and '' without a value; form goes on both inputs", () => {
      render(<MP name="period" form="payroll" defaultValue="2026-10" />);
      expect(hidden()).toHaveAttribute('name', 'period');
      expect(hidden()).toHaveValue('2026-10');
      expect(hidden()).toHaveAttribute('form', 'payroll');
      expect(input()).toHaveAttribute('form', 'payroll');
      expect(input()).not.toHaveAttribute('name');
      type('');
      leave();
      expect(hidden()).toHaveValue('');
    });

    it('resets to defaultValue, drops the message and closes', async () => {
      const { container } = render(
        <form>
          <MP name="period" defaultValue="2026-10" />
        </form>,
      );
      fireEvent.click(button());
      fireEvent.click(cell('2026-03'));
      expect(hidden()).toHaveValue('2026-03');
      type('abc');
      leave();
      expect(message()).toBe('Invalid month');
      key('ArrowDown', { altKey: true });
      expect(isOpen()).toBe(true);
      container.querySelector('form')!.reset();
      await aTaskLater();
      expect(input()).toHaveValue('10/2026');
      expect(hidden()).toHaveValue('2026-10');
      expect(isOpen()).toBe(false);
      expect(message()).toBeNull();
    });

    it('disables the input, the button and the hidden input together', () => {
      render(<MP name="period" disabled />);
      expect(input()).toBeDisabled();
      expect(button()).toBeDisabled();
      expect(hidden()).toBeDisabled();
      expect(root()).toHaveAttribute('data-disabled');
    });

    it('takes label, description, required and disabled from a Field, and gives it its message', () => {
      render(
        <Field label="Kỳ lương" description="Tháng trả lương." required>
          <MonthPicker locale="vi-VN" />
        </Field>,
      );
      expect(input()).toBe(screen.getByRole('textbox', { name: 'Kỳ lương' }));
      expect(input()).toBeRequired();
      const description = screen.getByText('Tháng trả lương.');
      expect(input().getAttribute('aria-describedby')!.split(' ')).toContain(description.id);
      type('abc');
      leave();
      expect(document.querySelector('.flg-month-picker .flg-field-error')).toBeNull();
      const described = input().getAttribute('aria-describedby')!.split(' ');
      expect(document.getElementById(described[described.length - 1]!)?.textContent).toBe(
        'Invalid month',
      );
      cleanup();
      render(
        <Field label="Kỳ lương" disabled>
          <MonthPicker name="period" />
        </Field>,
      );
      expect(input()).toBeDisabled();
      expect(button()).toBeDisabled();
      expect(hidden()).toBeDisabled();
    });

    it('opens nothing while read-only or disabled', () => {
      const { rerender } = render(<MP readOnly defaultValue="2026-10" />);
      expect(button()).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(button());
      key('ArrowDown', { altKey: true });
      expect(isOpen()).toBe(false);
      rerender(<MP disabled defaultValue="2026-10" />);
      fireEvent.click(button());
      expect(isOpen()).toBe(false);
      rerender(<MP defaultValue="2026-10" />);
      fireEvent.click(button());
      expect(isOpen()).toBe(true);
      rerender(<MP disabled defaultValue="2026-10" />);
      expect(isOpen()).toBe(false);
      cleanup();

      // A popup that a prop opened while read-only shows, and a month pressed in it changes nothing.
      const onValueChange = vi.fn();
      render(<MP readOnly defaultOpen defaultValue="2026-10" onValueChange={onValueChange} />);
      expect(isOpen()).toBe(true);
      fireEvent.click(cell('2026-03'));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(input()).toHaveValue('10/2026');
    });

    it('asks a controlling parent instead of opening', () => {
      const onOpenChange = vi.fn();
      const { rerender } = render(
        <MP open={false} onOpenChange={onOpenChange} defaultValue="2026-10" />,
      );
      fireEvent.click(button());
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(isOpen()).toBe(false);
      expect(popup().children).toHaveLength(0);
      // The parent opens it later: the grid starts afresh, on the month of the value.
      rerender(<MP open onOpenChange={onOpenChange} defaultValue="2026-10" />);
      expect(title()).toBe('2026');
      expect(tabStops()).toEqual(['2026-10']);
      cleanup();
      // A parent that agrees opens it.
      function Agreeing() {
        const [open, setOpen] = useState(false);
        return <MP open={open} onOpenChange={setOpen} defaultValue="2026-10" />;
      }
      render(<Agreeing />);
      key('ArrowDown', { altKey: true });
      expect(isOpen()).toBe(true);
      expect(cell('2026-10')).toHaveFocus();
    });
  });

  describe('dev warnings', () => {
    it('ignores a value, defaultValue, min, max or today that cannot be read', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<MP defaultValue="10/2026" min="soon" max="2026-13" today="today" />);
      for (const [name, given] of [
        ['defaultValue', '10/2026'],
        ['min', 'soon'],
        ['max', '2026-13'],
      ]) {
        expect(warn).toHaveBeenCalledWith(
          `${WARN_PREFIX} MonthPicker: ${name} "${given}" is not a month written YYYY-MM; it is ignored.`,
        );
      }
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} MonthPicker: today "today" is not a date written YYYY-MM-DD; it is ignored.`,
      );
      expect(input()).toHaveValue('');
      // Ignored months limit nothing.
      type('01/2000');
      leave();
      expect(hidden()).toHaveValue('2000-01');
      cleanup();

      render(<MP value="2026-10-01" onValueChange={() => {}} />);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} MonthPicker: value "2026-10-01" is not a month written YYYY-MM; it is ignored.`,
      );
      expect(input()).toHaveValue('');
    });

    it('ignores min after max', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<MP min="2026-12" max="2026-11" />);
      expect(warn).toHaveBeenCalledWith(
        `${WARN_PREFIX} MonthPicker: min (2026-12) is after max (2026-11); both are ignored.`,
      );
      type('01/2027');
      leave();
      expect(hidden()).toHaveValue('2027-01');
    });

    it('says nothing for months that are fine', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<MP defaultValue="2026-10" min="2026-01" max="2026-12" />);
      fireEvent.click(button());
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it('formats twelve months for a year, and nothing for a move inside it', () => {
    render(<MP defaultValue="2026-10" />);
    // `format` is a getter that hands out the bound function: every month formatted reads it. The
    // types call it a method, which `spyOn` does not take with 'get'.
    const formats = vi.spyOn(
      Intl.DateTimeFormat.prototype as unknown as { format: unknown },
      'format',
      'get',
    );
    const parts = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    const count = () => formats.mock.calls.length + parts.mock.calls.length;
    const restart = () => {
      formats.mockClear();
      parts.mockClear();
    };
    fireEvent.click(button());
    // 12 short names, 12 names read out, and the text read as it opens.
    expect(count()).toBeLessThanOrEqual(26);
    restart();
    fireEvent.click(yearButton('Next year'));
    expect(title()).toBe('2027');
    expect(count()).toBeLessThanOrEqual(24);
    restart();
    act(() => cell('2027-01').focus());
    for (const name of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft']) {
      gridKey(name);
    }
    expect(cell('2027-08')).toHaveFocus();
    expect(count()).toBe(0);
  });
});
