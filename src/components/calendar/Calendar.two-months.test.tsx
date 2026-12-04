import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { Calendar, CalendarView } from './Calendar';
import type { CalendarRange } from './Calendar';

/** Two months of a range in Vietnamese, the week from Monday, as R1 draws them. */
const C2 = {
  numberOfMonths: 2,
  mode: 'range',
  today: '2026-11-14',
  locale: 'vi-VN',
  weekStartsOn: 1,
} as const;

const range = (start: string, end: string): CalendarRange => [start, end];

/** The day button of a date: with two months a date can also be a hidden number of the other grid. */
const day = (iso: string) => document.querySelector<HTMLElement>(`button[data-date="${iso}"]`)!;
const cell = (iso: string) => day(iso).closest('td')!;
const titles = () =>
  Array.from(document.querySelectorAll('.flg-calendar-title'), (title) => title.textContent);
const previous = () => screen.getByRole('button', { name: 'Previous month' });
const next = () => screen.getByRole('button', { name: 'Next month' });
const press = (iso: string) => fireEvent.click(day(iso));
const key = (k: string, opts: { shiftKey?: boolean } = {}) =>
  fireEvent.keyDown(document.activeElement!, { key: k, ...opts });
const tabStops = () =>
  Array.from(
    document.querySelectorAll<HTMLElement>('button[data-date][tabindex="0"]'),
    (button) => button.dataset.date,
  );
const previewDates = () =>
  Array.from(
    document.querySelectorAll<HTMLElement>('td[data-preview] [data-date]'),
    (element) => element.dataset.date,
  );
const nov = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `2026-11-${String(from + i).padStart(2, '0')}`);
const dec = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `2026-12-${String(from + i).padStart(2, '0')}`);

describe('Calendar with two months', () => {
  beforeEach(() => resetDevWarnings());
  afterEach(() => vi.restoreAllMocks());

  it('draws two months side by side, the previous button before the first title and the next after the second', () => {
    render(<Calendar {...C2} defaultMonth="2026-11" />);
    expect(document.querySelector('.flg-calendar')).toHaveAttribute('data-months', '2');
    const months = Array.from(
      document.querySelectorAll<HTMLElement>('.flg-calendar-months > .flg-calendar-month'),
    );
    expect(months).toHaveLength(2);
    const parts = (month: HTMLElement) =>
      Array.from(month.querySelector('.flg-calendar-header')!.children, (child) =>
        child.classList.contains('flg-calendar-title') ? 'title' : child.getAttribute('aria-label'),
      );
    expect(parts(months[0]!)).toEqual(['Previous month', 'title']);
    expect(parts(months[1]!)).toEqual(['title', 'Next month']);
    expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
    months.forEach((month) => {
      const title = month.querySelector('.flg-calendar-title')!;
      expect(title).toHaveAttribute('aria-live', 'polite');
      expect(month.querySelector('table[role="grid"]')).toHaveAttribute(
        'aria-labelledby',
        title.id,
      );
    });
    expect(months[0]!.querySelector('.flg-calendar-title')!.id).not.toBe(
      months[1]!.querySelector('.flg-calendar-title')!.id,
    );
    expect(tabStops()).toEqual(['2026-11-14']);
    // The days of the month beside are numbers in each grid, not buttons.
    const outside = (month: HTMLElement, iso: string) =>
      month.querySelector(`[data-date="${iso}"]`)!;
    expect(outside(months[0]!, '2026-12-01').tagName).toBe('SPAN');
    expect(outside(months[0]!, '2026-12-01')).toHaveAttribute('data-outside');
    expect(outside(months[1]!, '2026-11-30').tagName).toBe('SPAN');
    expect(outside(months[1]!, '2026-11-30')).toHaveAttribute('data-outside');
  });

  it('keeps one month as it was with numberOfMonths 1', () => {
    const props = { today: '2026-11-14', defaultValue: '2026-11-17' };
    const one = renderToString(<Calendar {...props} numberOfMonths={1} />);
    expect(one).toBe(renderToString(<Calendar {...props} />));
    expect(one).not.toContain('data-months');
  });

  it('warns for numberOfMonths 3 and shows one month', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<Calendar {...C2} numberOfMonths={3 as 2} />);
    expect(warn).toHaveBeenCalledWith(
      `${WARN_PREFIX} <Calendar> numberOfMonths is 1 or 2; 1 is used.`,
    );
    expect(document.querySelectorAll('.flg-calendar-grid')).toHaveLength(1);
    expect(document.querySelector('.flg-calendar')).not.toHaveAttribute('data-months');
  });

  it('opens on the month of the start, moved so the right month is not after max nor the left before min; a controlled month is shown as given', () => {
    const { unmount } = render(
      <Calendar {...C2} value={range('2026-12-20', '2026-12-22')} max="2026-12-31" />,
    );
    expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
    unmount();

    // min and max in one month: the left month is min's, and every day of the right one is out.
    const second = render(<Calendar {...C2} min="2026-11-10" max="2026-11-20" />);
    expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
    for (const iso of dec(1, 31)) expect(day(iso)).toHaveAttribute('aria-disabled', 'true');
    second.unmount();

    render(<Calendar {...C2} month="2027-01" max="2026-12-31" />);
    expect(titles()).toEqual(['tháng 1 năm 2027', 'tháng 2 năm 2027']);
  });

  it('shows a value outside min and max on the left as it is, as one month does, and the buttons lead back', () => {
    const before = render(
      <Calendar {...C2} value={range('2026-10-03', '2026-10-08')} min="2026-11-01" />,
    );
    expect(titles()).toEqual(['tháng 10 năm 2026', 'tháng 11 năm 2026']);
    expect(tabStops()).toEqual(['2026-10-03']);
    expect(cell('2026-10-03')).toHaveAttribute('data-range', 'start');
    expect(previous()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(next());
    expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
    before.unmount();

    const after = render(
      <Calendar {...C2} value={range('2027-01-03', '2027-01-08')} max="2026-11-30" />,
    );
    expect(titles()).toEqual(['tháng 1 năm 2027', 'tháng 2 năm 2027']);
    expect(tabStops()).toEqual(['2027-01-03']);
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(previous());
    expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
    after.unmount();

    // 9999-12 has no month after it: it goes on the right.
    render(<Calendar {...C2} mode="single" value="9999-12-30" />);
    expect(titles()).toEqual(['tháng 11 năm 9999', 'tháng 12 năm 9999']);
  });

  it('moves both months with each button and stops at the months of min and max', () => {
    const onMonthChange = vi.fn();
    render(
      <Calendar
        {...C2}
        min="2026-10-05"
        max="2027-01-20"
        defaultMonth="2026-11"
        onMonthChange={onMonthChange}
      />,
    );
    fireEvent.click(next());
    expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(next());
    expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
    fireEvent.click(previous());
    fireEvent.click(previous());
    expect(titles()).toEqual(['tháng 10 năm 2026', 'tháng 11 năm 2026']);
    expect(previous()).toHaveAttribute('aria-disabled', 'true');
    expect(next()).not.toHaveAttribute('aria-disabled');
    fireEvent.click(previous());
    expect(titles()).toEqual(['tháng 10 năm 2026', 'tháng 11 năm 2026']);
    expect(onMonthChange.mock.calls).toEqual([['2026-12'], ['2026-11'], ['2026-10']]);
  });

  it('keeps the day with the tab stop in view when two months become one', () => {
    const one = { ...C2, numberOfMonths: 1 } as const;
    const first = render(<Calendar {...C2} defaultMonth="2026-11" />);
    act(() => day('2026-12-08').focus());
    first.rerender(<Calendar {...one} defaultMonth="2026-11" />);
    expect(titles()).toEqual(['tháng 12 năm 2026']);
    expect(tabStops()).toEqual(['2026-12-08']);
    first.rerender(<Calendar {...C2} defaultMonth="2026-11" />);
    expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
    expect(tabStops()).toEqual(['2026-12-08']);
    // A day in the left month: that month stays.
    first.rerender(<Calendar {...one} defaultMonth="2026-11" />);
    expect(titles()).toEqual(['tháng 12 năm 2026']);
    first.unmount();

    // The month of max went on the right; a day in the left month is the one kept.
    const range2 = { ...C2, value: range('2026-12-20', '2026-12-22'), max: '2026-12-31' };
    const second = render(<Calendar {...range2} />);
    act(() => day('2026-11-10').focus());
    second.rerender(<Calendar {...range2} numberOfMonths={1} />);
    expect(titles()).toEqual(['tháng 11 năm 2026']);
    expect(tabStops()).toEqual(['2026-11-10']);
    second.unmount();

    // A month that is controlled is the parent's.
    const third = render(<Calendar {...C2} month="2026-11" />);
    act(() => day('2026-12-08').focus());
    third.rerender(<Calendar {...one} month="2026-11" />);
    expect(titles()).toEqual(['tháng 11 năm 2026']);
  });

  it('keeps the window while the focus stays in it and moves it the least when it leaves', () => {
    render(<Calendar {...C2} defaultMonth="2026-11" />);
    act(() => day('2026-11-30').focus());
    key('ArrowRight');
    expect(day('2026-12-01')).toHaveFocus();
    expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
    key('PageUp');
    expect(day('2026-11-01')).toHaveFocus();
    expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
    // Forwards out of the window: the month of the day becomes the right month.
    key('PageDown', { shiftKey: true });
    expect(day('2027-11-01')).toHaveFocus();
    expect(titles()).toEqual(['tháng 10 năm 2027', 'tháng 11 năm 2027']);
    // Backwards: it becomes the left month.
    key('PageUp', { shiftKey: true });
    expect(day('2026-11-01')).toHaveFocus();
    expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
  });

  it('moves across the end of the year, and stops at a max in January', () => {
    const onMonthChange = vi.fn();
    const { unmount } = render(
      <Calendar {...C2} defaultMonth="2026-11" onMonthChange={onMonthChange} />,
    );
    act(() => day('2026-12-31').focus());
    key('ArrowRight');
    expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
    expect(day('2027-01-01')).toHaveFocus();
    expect(onMonthChange).toHaveBeenCalledWith('2026-12');
    key('ArrowLeft');
    expect(day('2026-12-31')).toHaveFocus();
    expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
    unmount();

    render(<Calendar {...C2} max="2027-01-10" defaultMonth="2026-12" />);
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    act(() => day('2027-01-08').focus());
    key('End');
    expect(day('2027-01-10')).toHaveFocus();
    key('ArrowDown');
    expect(day('2027-01-10')).toHaveFocus();
    expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
  });

  it('draws a range across both months, with no band on the hidden days', () => {
    render(<Calendar {...C2} value={range('2026-11-20', '2026-12-05')} />);
    expect(cell('2026-11-20')).toHaveAttribute('data-range', 'start');
    for (const iso of [...nov(21, 30), ...dec(1, 4)]) {
      expect(cell(iso)).toHaveAttribute('data-range', 'middle');
    }
    expect(cell('2026-12-05')).toHaveAttribute('data-range', 'end');
    // The same dates are hidden numbers in the other grid, outside the band.
    expect(document.querySelectorAll('[data-outside][data-date="2026-12-01"]')).toHaveLength(1);
    expect(document.querySelectorAll('td[data-range] [data-outside]')).toHaveLength(0);
  });

  it('previews from a pressed start across both months', () => {
    render(<Calendar {...C2} />);
    press('2026-11-28');
    fireEvent.mouseEnter(day('2026-12-03'));
    expect(previewDates()).toEqual([...nov(28, 30), ...dec(1, 3)]);
  });

  describe('the view a range picker drives', () => {
    const spies = () => ({
      onPendingChange: vi.fn(),
      onComplete: vi.fn(),
      onValueChange: vi.fn(),
    });

    it('takes a pending start from its parent and finishes the range on the next press, swapping the ends', () => {
      const props = { ...C2, ...spies() };
      const { rerender } = render(
        <CalendarView {...props} pending={{ date: '2026-11-17', restart: false }} />,
      );
      press('2026-11-21');
      expect(props.onPendingChange).toHaveBeenCalledWith(null);
      expect(props.onComplete).toHaveBeenCalledWith(['2026-11-17', '2026-11-21']);
      expect(props.onValueChange).toHaveBeenCalledWith(['2026-11-17', '2026-11-21']);
      rerender(<CalendarView {...props} pending={{ date: '2026-11-17', restart: false }} />);
      press('2026-11-10');
      expect(props.onComplete).toHaveBeenLastCalledWith(['2026-11-10', '2026-11-17']);
      expect(props.onValueChange).toHaveBeenLastCalledWith(['2026-11-10', '2026-11-17']);
    });

    it('starts a new range on a press before a start that waits with restart, and ends it on a press after', () => {
      const props = { ...C2, ...spies() };
      const { rerender } = render(
        <CalendarView {...props} pending={{ date: '2026-11-17', restart: true }} />,
      );
      press('2026-11-10');
      expect(props.onPendingChange).toHaveBeenCalledWith({ date: '2026-11-10', restart: false });
      expect(props.onComplete).not.toHaveBeenCalled();
      rerender(<CalendarView {...props} pending={{ date: '2026-11-17', restart: true }} />);
      press('2026-11-21');
      expect(props.onComplete).toHaveBeenCalledWith(['2026-11-17', '2026-11-21']);
      // A day before the start is a new start: the preview is that day alone.
      fireEvent.mouseEnter(day('2026-11-12'));
      expect(cell('2026-11-12')).toHaveAttribute('data-range', 'single');
      expect(previewDates()).toEqual(['2026-11-12']);
    });

    it('leaves Esc to the popup when the start waits with restart, and drops a pressed one', () => {
      const props = { ...C2, ...spies() };
      const { rerender } = render(
        <CalendarView {...props} pending={{ date: '2026-11-17', restart: true }} />,
      );
      expect(fireEvent.keyDown(day('2026-11-17'), { key: 'Escape' })).toBe(true);
      expect(props.onPendingChange).not.toHaveBeenCalled();
      rerender(<CalendarView {...props} pending={{ date: '2026-11-17', restart: false }} />);
      expect(fireEvent.keyDown(day('2026-11-17'), { key: 'Escape' })).toBe(false);
      expect(props.onPendingChange).toHaveBeenCalledWith(null);
    });

    it('calls onComplete for the range it already holds, and not onValueChange', () => {
      const props = { ...C2, ...spies() };
      render(<CalendarView {...props} value={range('2026-11-17', '2026-11-21')} />);
      press('2026-11-17');
      press('2026-11-21');
      expect(props.onComplete).toHaveBeenCalledTimes(1);
      expect(props.onComplete).toHaveBeenCalledWith(['2026-11-17', '2026-11-21']);
      expect(props.onValueChange).not.toHaveBeenCalled();
    });

    it('draws and reads a locked day as unavailable, never the start, and a press on it does nothing', () => {
      const props = { ...C2, ...spies() };
      const isLocked = (d: string, s: string | null) => s !== null && (d > '2026-11-20' || d === s);
      render(
        <CalendarView
          {...props}
          pending={{ date: '2026-11-17', restart: false }}
          isLocked={isLocked}
        />,
      );
      expect(day('2026-11-21')).toHaveAttribute('aria-disabled', 'true');
      expect(day('2026-11-17')).not.toHaveAttribute('aria-disabled');
      expect(day('2026-11-18')).not.toHaveAttribute('aria-disabled');
      // The pointer on a locked day draws no band to it.
      fireEvent.mouseEnter(day('2026-11-21'));
      expect(previewDates()).toEqual(['2026-11-17']);
      press('2026-11-21');
      press('2026-11-17');
      expect(props.onPendingChange).not.toHaveBeenCalled();
      expect(props.onComplete).not.toHaveBeenCalled();
      expect(props.onValueChange).not.toHaveBeenCalled();
    });

    it('puts the tab stop on defaultFocus when it mounts', () => {
      render(<CalendarView {...C2} defaultFocus="2026-12-05" />);
      expect(tabStops()).toEqual(['2026-12-05']);
    });
  });

  it('formats each day once, and nothing while the pointer moves', () => {
    // `format` is a getter that hands out the bound function: every date formatted reads it. The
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
    render(<Calendar {...C2} defaultMonth="2026-11" />);
    // November | December: 2 titles + 14 weekday names + 30 + 31 day names.
    expect(count()).toBeLessThanOrEqual(77);
    restart();
    fireEvent.click(next());
    expect(titles()).toEqual(['tháng 12 năm 2026', 'tháng 1 năm 2027']);
    expect(count()).toBeLessThanOrEqual(77);
    restart();
    press('2026-12-03');
    const january = ['2027-01-01', '2027-01-04', '2027-01-15', '2027-01-20', '2027-01-31'];
    for (const iso of [...dec(5, 9), ...january]) fireEvent.mouseEnter(day(iso));
    act(() => day('2026-12-10').focus());
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft']) key(k);
    expect(day('2026-12-25')).toHaveFocus();
    expect(previewDates()).toEqual(dec(3, 25));
    expect(count()).toBe(0);
  });
});
