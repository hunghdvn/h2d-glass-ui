/**
 * The twelve months of a year to choose one from, with buttons to the years beside: the popup of a
 * MonthPicker. No 'use client': it holds no state of the picker, only its own (the year shown and the
 * month the keyboard is on, so a key in the grid renders the grid alone), and is imported by a client
 * module. A press on a month is the picker's, through the `data-month` of its button.
 */

import { useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import {
  addMonthsToMonth,
  clampIso,
  compareMonth,
  formatMonthYear,
  isIsoMonth,
  isUnavailable,
  monthShortName,
} from '../../internal/date';
import { ChevronIcon } from '../../internal/icons';
import { hasModifier } from '../../internal/roving';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { IconButton } from '../icon-button/IconButton';

export interface MonthGridProps {
  /** The chosen month, `'YYYY-MM'`, or `null`. */
  value: string | null;
  /** The month of today, `'YYYY-MM'`; `null` until today is known. */
  todayMonth: string | null;
  /** The first month that can be chosen, `'YYYY-MM'`. */
  min?: string;
  /** The last month that can be chosen, `'YYYY-MM'`. */
  max?: string;
  isMonthUnavailable?: (month: string) => boolean;
  locale: string;
  labels: { previousYear: string; nextYear: string };
}

const FIRST_MONTH = '0001-01';
const LAST_MONTH = '9999-12';

/** The index of the first month of each of the four rows of three. */
const ROWS = [0, 3, 6, 9];

const PREVIOUS = <ChevronIcon direction="left" />;
const NEXT = <ChevronIcon direction="right" />;

const yearOf = (month: string) => Number(month.slice(0, 4));

/** The month of a year, `'YYYY-MM'`; `index` 1 to 12. */
const monthOf = (year: number, index: number) =>
  `${String(year).padStart(4, '0')}-${String(index).padStart(2, '0')}`;

/** The months a key moves by, from a month at `index` (1 to 12) in its row of three. */
function moveBy(key: string, index: number): number | null {
  switch (key) {
    case 'ArrowLeft':
      return -1;
    case 'ArrowRight':
      return 1;
    case 'ArrowUp':
      return -3;
    case 'ArrowDown':
      return 3;
    case 'Home':
      return -((index - 1) % 3);
    case 'End':
      return 2 - ((index - 1) % 3);
    case 'PageUp':
      return -12;
    case 'PageDown':
      return 12;
    default:
      return null;
  }
}

/**
 * The year of twelve months of a MonthPicker (M1): its title, the year buttons and a grid of four rows
 * of three, with the keys of a calendar grid (spec §6.3 MonthPicker).
 */
export function MonthGrid(props: MonthGridProps): ReactElement {
  const { value, todayMonth, min, max, isMonthUnavailable, locale, labels } = props;
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  // Months compare as text the way dates do, so the rule of a date control holds for a month.
  const unavailable = (month: string) =>
    isUnavailable(month, { min, max, isDateUnavailable: isMonthUnavailable });
  const clamp = (month: string) => clampIso(month, min ?? FIRST_MONTH, max ?? LAST_MONTH);

  // The month the user last moved to, by the keys or the focus, and the year they went to; `null`
  // until they do. Until then the grid starts on the month of the value as it is (one outside
  // [min, max] too, as a Calendar shows the month of its value), else on the month of today moved
  // into [min, max], and shows its year. With neither (today not read yet) it waits, empty: the
  // render that brings today draws it, and the picker puts the focus in it then.
  const [focused, setFocused] = useState<string | null>(null);
  const [shownYear, setShownYear] = useState<number | null>(null);
  const start = value ?? (todayMonth === null ? null : clamp(todayMonth));
  const year = shownYear ?? (start === null ? null : yearOf(start));

  const inYear = (month: string | null): month is string =>
    month !== null && year !== null && yearOf(month) === year;
  // The month with the tab stop: the one the user moved to, else the value, as they are; else today,
  // else January, moved into [min, max] when that stays in the year shown (a year with no month to
  // choose keeps its own).
  let tabStop: string | null = null;
  if (year !== null) {
    if (inYear(focused)) tabStop = focused;
    else if (inYear(value)) tabStop = value;
    else {
      const month = inYear(todayMonth) ? todayMonth : monthOf(year, 1);
      const moved = clamp(month);
      tabStop = inYear(moved) ? moved : month;
    }
  }

  // The words change with the year and the locale only, not with a key that moves inside the year.
  const names = useMemo(
    () =>
      year === null
        ? []
        : Array.from({ length: 12 }, (_, i) => {
            const month = monthOf(year, i + 1);
            return {
              month,
              short: monthShortName(month, locale),
              full: formatMonthYear(month, locale),
            };
          }),
    [year, locale],
  );

  // A key that crosses into another year asks for focus on a button that exists only after the render
  // that shows that year.
  const pendingFocus = useRef<string | null>(null);
  const focusMonth = (month: string) =>
    rootRef.current?.querySelector<HTMLElement>(`button[data-month="${month}"]`)?.focus();
  useIsoLayoutEffect(() => {
    const month = pendingFocus.current;
    if (month === null) return;
    pendingFocus.current = null;
    focusMonth(month);
  });

  const onMonthKeyDown = (event: KeyboardEvent<HTMLButtonElement>, month: string) => {
    // Alt+←, Ctrl+Home and the like belong to the browser; Enter and Space are the button's click.
    if (hasModifier(event)) return;
    const by = moveBy(event.key, Number(month.slice(5)));
    if (by === null) return;
    event.preventDefault();
    const raw = addMonthsToMonth(month, by);
    // A key past 0001-01 or 9999-12 gives text that is no month ('10000-01'), which would compare
    // wrongly as text: it is the end there is in the direction the key goes.
    const next = clamp(isIsoMonth(raw) ? raw : by < 0 ? FIRST_MONTH : LAST_MONTH);
    setFocused(next);
    if (yearOf(next) === year) {
      focusMonth(next);
      return;
    }
    pendingFocus.current = next;
    setShownYear(yearOf(next));
  };

  // The year a button leads to, or null where it stops: before a year that is all before `min`, or
  // after one that is all after `max`, and at the first and last year there is.
  const stepTo = (delta: -1 | 1): number | null => {
    if (year === null) return null;
    const to = year + delta;
    if (to < 1 || to > 9999) return null;
    const edge = monthOf(to, delta < 0 ? 12 : 1);
    const end = delta < 0 ? min : max;
    if (end !== undefined && compareMonth(edge, end) === delta) return null;
    return to;
  };
  // The focus stays on the button; the tab stop goes where the rule puts it in the year shown.
  const step = (delta: -1 | 1) => {
    const to = stepTo(delta);
    if (to !== null) setShownYear(to);
  };

  return (
    <div ref={rootRef} className="flg-calendar flg-month-calendar">
      <div className="flg-calendar-header">
        <div id={titleId} className="flg-calendar-title" aria-live="polite">
          {year === null ? '' : String(year)}
        </div>
        {/* At an end a year button does nothing but keeps `aria-disabled` and its place in the Tab
            order, as the month buttons of a Calendar do. */}
        <IconButton
          variant="ghost"
          size="sm"
          aria-label={labels.previousYear}
          aria-disabled={stepTo(-1) === null || undefined}
          onClick={() => step(-1)}
        >
          {PREVIOUS}
        </IconButton>
        <IconButton
          variant="ghost"
          size="sm"
          aria-label={labels.nextYear}
          aria-disabled={stepTo(1) === null || undefined}
          onClick={() => step(1)}
        >
          {NEXT}
        </IconButton>
      </div>
      <table role="grid" aria-labelledby={titleId} className="flg-calendar-grid flg-month-grid">
        <tbody>
          {/* Before a year is known the grid is empty, as a Calendar's is before its month. */}
          {(year === null ? [] : ROWS).map((first) => (
            <tr key={first}>
              {names.slice(first, first + 3).map(({ month, short, full }) => {
                const chosen = month === value;
                const current = month === todayMonth;
                return (
                  <td
                    key={month}
                    role="gridcell"
                    className="flg-calendar-cell"
                    aria-selected={chosen || undefined}
                    data-chosen={chosen ? '' : undefined}
                  >
                    <button
                      type="button"
                      className="flg-calendar-day"
                      data-month={month}
                      data-today={current ? '' : undefined}
                      tabIndex={month === tabStop ? 0 : -1}
                      aria-label={full}
                      aria-current={current ? 'date' : undefined}
                      aria-disabled={unavailable(month) || undefined}
                      onFocus={() => setFocused(month)}
                      onKeyDown={(event) => onMonthKeyDown(event, month)}
                    >
                      {short}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
