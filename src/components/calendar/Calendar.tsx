'use client';

import { clsx } from 'clsx';
import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  FocusEvent,
  ForwardRefExoticComponent,
  HTMLAttributes,
  KeyboardEvent,
  RefAttributes,
} from 'react';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import {
  addDays,
  addMonths,
  addMonthsToMonth,
  addYears,
  clampIso,
  compareIso,
  compareMonth,
  endOfWeek,
  formatDate,
  formatMonthYear,
  isIsoDate,
  isIsoMonth,
  isoMonthOf,
  isUnavailable,
  monthGrid,
  startOfWeek,
  todayIso,
  weekdayNames,
} from '../../internal/date';
import { checkedIso, checkedLimits } from '../../internal/date-props';
import { ChevronIcon } from '../../internal/icons';
import { mergeRefs } from '../../internal/merge-refs';
import { hasModifier } from '../../internal/roving';
import { useControllableState } from '../../internal/use-controllable-state';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { devWarn } from '../../internal/warn';
import { IconButton } from '../icon-button/IconButton';

/** The words the calendar says itself; translate them with the rest of the page. */
export interface CalendarLabels {
  /** Default `"Previous month"`. */
  previousMonth?: string;
  /** Default `"Next month"`. */
  nextMonth?: string;
}

type CalendarBaseProps = Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> & {
  /** The month shown, `'YYYY-MM'`. Pass it with `onMonthChange` to control it. */
  month?: string;
  /** The month shown at first, when `month` is not controlled. */
  defaultMonth?: string;
  /** Called with the month the user goes to, by the buttons or by the keys. */
  onMonthChange?: (month: string) => void;
  /** The first date that can be chosen, `'YYYY-MM-DD'`. Earlier dates are shown but cannot be chosen. */
  min?: string;
  /** The last date that can be chosen, `'YYYY-MM-DD'`. */
  max?: string;
  /** Marks a date that cannot be chosen, for example a day that is fully booked. */
  isDateUnavailable?: (date: string) => boolean;
  /** The day the week starts on, 0 (Sunday) to 6 (Saturday). Default 0, for every locale. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** BCP 47 locale of the month, the weekdays and the day names. Default `"en-US"`. */
  locale?: string;
  /**
   * The date to call today, `'YYYY-MM-DD'`. Without it today is read from the clock after the first
   * render, so the server cannot mark it. Pass it in tests and demos so that nothing changes with the
   * day they run.
   */
  today?: string;
  /** The words of the buttons. */
  labels?: CalendarLabels;
  /**
   * How many months are shown side by side: 1 (the default) or 2. With two, `month` is the one on the
   * left, the buttons move both, and the keys cross from one to the other.
   */
  numberOfMonths?: 1 | 2;
};

/** The two ends of a range, `['2026-11-12', '2026-11-16']`, the first not after the second. */
export type CalendarRange = [string, string];

export type CalendarProps =
  | (CalendarBaseProps & {
      /** One date (the default) or a range of dates. */
      mode?: 'single';
      /** The chosen date, `'YYYY-MM-DD'`; `null` is no date. Pass it with `onValueChange` to control it. */
      value?: string | null;
      /** The chosen date at first, when `value` is not controlled. */
      defaultValue?: string;
      /** Called with the date the user chooses; not called when the parent changes `value`. */
      onValueChange?: (value: string) => void;
    })
  | (CalendarBaseProps & {
      mode: 'range';
      /** The chosen range, `[start, end]`; `null` is no range. Pass it with `onValueChange` to control it. */
      value?: CalendarRange | null;
      /** The chosen range at first, when `value` is not controlled. */
      defaultValue?: CalendarRange;
      /**
       * Called with `[start, end]` when the user picks the end, the earlier day first. Picking the start
       * calls nothing; not called when the parent changes `value`.
       */
      onValueChange?: (value: CalendarRange) => void;
    });

/** The first pick of a range while it waits for the second. */
export interface PendingStart {
  /** The day picked first, `'YYYY-MM-DD'`. */
  date: string;
  /**
   * The start came from the value, not from a press (a range picker opened from its end): a press
   * before it starts a new range instead of ending one, and Esc is left to the popup around.
   */
  restart: boolean;
}

/** The props of the calendar that a range picker drives, on top of those of `Calendar`. */
export type CalendarViewProps = CalendarProps & {
  /** The start that waits for the end, or `null` for none; controlled when not undefined. */
  pending?: PendingStart | null;
  /** Called with the start that a pick leaves waiting, and with `null` when the range is finished or Esc drops it. */
  onPendingChange?: (pending: PendingStart | null) => void;
  /**
   * Locks a day by the start that waits (`null` when none): it is drawn and read as unavailable, and
   * a press on it does nothing. The start itself is never drawn locked.
   */
  isLocked?: (date: string, pendingStart: string | null) => boolean;
  /** Called with the range of every second pick, the one already chosen too. */
  onComplete?: (range: CalendarRange) => void;
  /** The day with the tab stop when the calendar mounts. */
  defaultFocus?: string;
};

/** What the calendar holds: a date in single mode, a pair of dates in range mode, or nothing. */
type CalendarValue = string | CalendarRange | null;

/** `value` as it is, or undefined with a warning that names the prop when it is not a date or month. */
const checked = (name: string, value: string | null | undefined, kind: 'date' | 'month') =>
  checkedIso('Calendar', name, value, kind);

/** The value as the warning shows it. The library never throws on misuse, and JSON cannot write a circular object or a BigInt. */
function describe(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    try {
      return String(value);
    } catch {
      return 'it';
    }
  }
}

/**
 * `value` as a range with its ends in order, or undefined with a warning that names the prop when it
 * is not a pair of dates. A start after the end has an obvious meaning, so the two change places.
 */
function checkedRange(name: string, value: unknown): CalendarRange | undefined {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value) && value.length === 2) {
    const [start, end] = value as unknown[];
    if (
      typeof start === 'string' &&
      typeof end === 'string' &&
      isIsoDate(start) &&
      isIsoDate(end)
    ) {
      if (compareIso(start, end) <= 0) return [start, end];
      devWarn(
        `Calendar: ${name} starts on ${start}, which is after its end ${end}; the two are swapped.`,
      );
      return [end, start];
    }
  }
  devWarn(
    `Calendar: ${name} ${describe(value)} is not a range written [YYYY-MM-DD, YYYY-MM-DD]; it is ignored.`,
  );
  return undefined;
}

const FIRST_DATE = '0001-01-01';
const LAST_DATE = '9999-12-31';

const FULL_DATE: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
};

const PREVIOUS = <ChevronIcon direction="left" />;
const NEXT = <ChevronIcon direction="right" />;

/** A month as its grid draws it. */
interface MonthView {
  month: string;
  rows: { date: string; inMonth: boolean }[][];
  title: string;
  /** The full date that names each day button. */
  days: Map<string, string>;
}

/**
 * The grid and the words of one month. They change with the month, the week start and the locale
 * only, not with the pointer, which renders the calendar again on every day it crosses while a range
 * start waits. `null` for no month, and for one past 9999-12 (the right month of a window there).
 */
function useMonthView(month: string | null, weekStartsOn: number, locale: string) {
  return useMemo((): MonthView | null => {
    if (month === null || !isIsoMonth(month)) return null;
    const rows = monthGrid(month, weekStartsOn);
    return {
      month,
      rows,
      title: formatMonthYear(month, locale),
      days: new Map(
        rows
          .flat()
          .filter((cell) => cell.inMonth)
          .map((cell) => [cell.date, formatDate(cell.date, locale, FULL_DATE)]),
      ),
    };
  }, [month, weekStartsOn, locale]);
}

/**
 * The calendar with the props that a range picker drives: a start that waits (`pending`), days locked
 * by it (`isLocked`), every second pick (`onComplete`) and the day with the tab stop at mount
 * (`defaultFocus`). Internal: the package exports it as `Calendar`, the same component without them.
 */
export const CalendarView = forwardRef<HTMLDivElement, CalendarViewProps>(function Calendar(
  {
    mode = 'single',
    value: valueProp,
    defaultValue,
    onValueChange,
    month: monthProp,
    defaultMonth,
    onMonthChange,
    min: minProp,
    max: maxProp,
    isDateUnavailable,
    weekStartsOn = 0,
    locale = 'en-US',
    today: todayProp,
    labels,
    numberOfMonths,
    pending: pendingProp,
    onPendingChange,
    isLocked,
    onComplete,
    defaultFocus,
    className,
    onFocus,
    onKeyDown,
    ...props
  },
  forwardedRef,
) {
  const titleId = useId();
  // The title of the right month. Hooks run whatever the props, so it is taken with one month too.
  const secondTitleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const ref = useMemo(() => mergeRefs(forwardedRef, rootRef), [forwardedRef]);

  if (numberOfMonths !== undefined && numberOfMonths !== 1 && numberOfMonths !== 2) {
    devWarn('<Calendar> numberOfMonths is 1 or 2; 1 is used.');
  }
  const monthCount = numberOfMonths === 2 ? 2 : 1;

  // A date or month that cannot be read is left out, so a typo shows a calendar without it, not none.
  const { min, max } = checkedLimits('Calendar', minProp, maxProp);
  const todayGiven = checked('today', todayProp, 'date');

  const isRange = mode === 'range';
  // The union of the props types `onValueChange` by `mode`. Here the mode is a value, so the handler
  // is taken as one that gets whatever the calendar holds: it is given the shape of its own mode.
  const notify = onValueChange as ((value: CalendarValue) => void) | undefined;
  const readValue = (name: string, raw: unknown): CalendarValue | undefined =>
    isRange ? checkedRange(name, raw) : checked(name, raw as string | null | undefined, 'date');
  const [value, setValue] = useControllableState<CalendarValue>({
    // `null` is a controlled calendar without a date; `undefined` leaves the value to the calendar.
    value: valueProp === undefined ? undefined : (readValue('value', valueProp) ?? null),
    defaultValue: readValue('defaultValue', defaultValue) ?? null,
    onChange: (next) => {
      if (next !== null) notify?.(next);
    },
    name: 'Calendar value',
  });
  // The shape that the other mode left in the state (a `mode` that changes) is not read.
  const committed: CalendarRange | null = isRange && Array.isArray(value) ? value : null;
  const single: string | null = !isRange && typeof value === 'string' ? value : null;
  // The date that sets the month and the tab stop: the chosen date, or the start of the range.
  const anchor = committed?.[0] ?? single;

  // The first pick of a range, until the second one finishes it (or Esc drops it); a range picker may
  // hold it. It belongs to range mode: a parent that switches to single drops it, so no band is drawn
  // and Esc is not taken from a Dialog around the calendar, and it does not come back with range mode.
  const [pendingState, setPending, resetPending] = useControllableState<PendingStart | null>({
    value: pendingProp,
    defaultValue: null,
    onChange: onPendingChange,
    name: 'Calendar pending',
  });
  const pending = isRange ? pendingState : null;
  useIsoLayoutEffect(() => {
    if (!isRange) resetPending(null);
  }, [isRange, resetPending]);
  // The day under the pointer or with the focus, for the preview band.
  const [pointed, setPointed] = useState<string | null>(null);
  // A month that cannot be read is ignored whole, so the month stays the calendar's to move.
  const monthGiven = checked('month', monthProp, 'month');
  const [monthState, setMonth, resetMonth] = useControllableState<string | null>({
    value: monthGiven,
    defaultValue: checked('defaultMonth', defaultMonth, 'month') ?? null,
    onChange: (next) => {
      if (next !== null) onMonthChange?.(next);
    },
    name: 'Calendar month',
  });

  // Today comes from the clock only after mount, so the server and the first client render agree.
  const [clock, setClock] = useState<string | null>(null);
  const today = todayGiven ?? clock;
  const hasTodayProp = todayGiven !== undefined;
  useEffect(() => {
    if (hasTodayProp) return undefined;
    setClock(todayIso());
    // A page left open past midnight reads the clock again when it is shown.
    const onVisible = () => {
      if (document.visibilityState === 'visible') setClock(todayIso());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [hasTodayProp]);

  // The month shown, on the left with two months; `null` until it is known: with no month, value or
  // today the month is the machine's, read above. Today's month is moved into [min, max]: a birthdate
  // calendar (`max` years ago) opens on the last month a day can be chosen in, not on one where every
  // day is struck through.
  const minMonth = min === undefined ? undefined : isoMonthOf(min);
  const maxMonth = max === undefined ? undefined : isoMonthOf(max);
  const found: string | null =
    monthState ??
    (anchor !== null ? isoMonthOf(anchor) : null) ??
    (today !== null ? clampIso(isoMonthOf(today), minMonth, maxMonth) : null);
  // With two months, the month of `max` (or 9999-12, which has no month after it) goes on the right:
  // the window starts a month earlier, unless that is before the month of `min`, which wins. A month
  // outside [min, max], such as that of a value a rule has since moved past, is shown on the left as
  // it is, as one month shows it; so is a month that is controlled.
  const leftOfTwo = (month: string) => {
    if (monthGiven !== undefined || (month !== maxMonth && month !== '9999-12')) return month;
    const back = addMonthsToMonth(month, -1);
    return isIsoMonth(back) && (minMonth === undefined || compareMonth(back, minMonth) >= 0)
      ? back
      : month;
  };
  const shown = found !== null && monthCount === 2 ? leftOfTwo(found) : found;

  const left = useMonthView(shown, weekStartsOn, locale);
  const right = useMonthView(
    monthCount === 2 && shown !== null ? addMonthsToMonth(shown, 1) : null,
    weekStartsOn,
    locale,
  );
  // The weekday names are the same for both grids: read once.
  const hasMonth = shown !== null;
  const weekdays = useMemo(
    () =>
      hasMonth
        ? {
            short: weekdayNames(locale, weekStartsOn, 'short'),
            long: weekdayNames(locale, weekStartsOn, 'long'),
          }
        : null,
    [hasMonth, locale, weekStartsOn],
  );

  // Whether a date is in a month shown: the window of one or two months.
  const lastShown = right?.month ?? shown;
  const inWindow = (date: string) =>
    shown !== null &&
    lastShown !== null &&
    compareMonth(isoMonthOf(date), shown) >= 0 &&
    compareMonth(isoMonthOf(date), lastShown) <= 0;

  // An uncontrolled month follows a value that the parent moves out of the months shown, so a
  // calendar whose value is set from outside (a "Today" button) shows it. Not on the first render,
  // and not on later renders: a user who has gone to another month is not pulled back.
  // A range counts by its start, a string: a parent that passes the same dates in a new array on
  // every render has not moved the value.
  // Not for the value of the user's own pick, which `choose` notes here before it sets it: an end
  // chosen after paging to a later month would throw the view back to the start and unmount the
  // focused day. The note is the start the pick makes, and a controlled parent that takes the pick
  // renders that start; it is read once, by the next change of the value.
  const lastAnchor = useRef(anchor);
  const picked = useRef<string | null>(null);
  const anchorShown = anchor !== null && inWindow(anchor);
  useIsoLayoutEffect(() => {
    if (lastAnchor.current === anchor) return;
    lastAnchor.current = anchor;
    const own = picked.current !== null && picked.current === anchor;
    picked.current = null;
    if (own || anchor === null || shown === null || anchorShown) return;
    resetMonth(isoMonthOf(anchor));
  }, [anchor, shown, anchorShown, resetMonth]);

  const unavailable = (date: string) => isUnavailable(date, { min, max, isDateUnavailable });
  // A day that the start that waits rules out, for a range picker's `minDays`, `maxDays` and the like.
  const locked = (date: string) => isLocked?.(date, pending?.date ?? null) === true;

  // The day with the tab stop: the one the user last moved to, while it is in a month shown;
  // otherwise the chosen day, today, or the first day of the left month that can be chosen.
  const [focusIso, setFocusIso] = useState<string | null>(defaultFocus ?? null);
  // Two months that become one (a resize that leaves no room for two) keep that day in view: when it
  // was in the right month, that month is the one shown. Set as this render finds it, so the render
  // that shows one month shows that one, and a picker can put the focus back on the day.
  const [countSeen, setCountSeen] = useState(monthCount);
  if (countSeen !== monthCount) {
    setCountSeen(monthCount);
    if (monthCount === 1 && found !== null && focusIso !== null) {
      const wasLeft = leftOfTwo(found);
      const month = isoMonthOf(focusIso);
      if (month !== found && (month === wasLeft || month === addMonthsToMonth(wasLeft, 1))) {
        resetMonth(month);
      }
    }
  }
  let focusDate: string | null = null;
  if (shown !== null) {
    if (focusIso !== null && inWindow(focusIso)) focusDate = focusIso;
    else if (anchor !== null && inWindow(anchor)) focusDate = anchor;
    else if (today !== null && inWindow(today)) focusDate = today;
    else {
      const days = (left?.rows ?? []).flat().filter((cell) => cell.inMonth);
      focusDate = (days.find((cell) => !unavailable(cell.date)) ?? days[0])?.date ?? null;
    }
  }

  // A key that crosses into another month asks for focus on a button that exists only after the
  // render that shows that month.
  const pendingFocus = useRef<string | null>(null);
  const focusButton = (date: string) =>
    rootRef.current?.querySelector<HTMLElement>(`button[data-date="${date}"]`)?.focus();
  useIsoLayoutEffect(() => {
    const date = pendingFocus.current;
    if (date === null) return;
    pendingFocus.current = null;
    focusButton(date);
  });

  const target = (from: string, key: string, shift: boolean): string | null => {
    switch (key) {
      case 'ArrowLeft':
        return addDays(from, -1);
      case 'ArrowRight':
        return addDays(from, 1);
      case 'ArrowUp':
        return addDays(from, -7);
      case 'ArrowDown':
        return addDays(from, 7);
      case 'Home':
        return startOfWeek(from, weekStartsOn);
      case 'End':
        return endOfWeek(from, weekStartsOn);
      case 'PageUp':
        return shift ? addYears(from, -1) : addMonths(from, -1);
      case 'PageDown':
        return shift ? addYears(from, 1) : addMonths(from, 1);
      default:
        return null;
    }
  };

  const onDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>, date: string) => {
    if (hasModifier(event)) return;
    const raw = target(date, event.key, event.shiftKey);
    if (raw === null) return;
    event.preventDefault();
    // A key past year 0001 or 9999 gives text that is no date ('10000-01-01'), which would compare
    // wrongly as a string: it is the end of the calendar in the direction the key goes.
    const next = isIsoDate(raw)
      ? raw
      : ['ArrowLeft', 'ArrowUp', 'Home', 'PageUp'].includes(event.key)
        ? FIRST_DATE
        : LAST_DATE;
    // The focus stops at the edge of [min, max] instead of going where no date can be chosen, and
    // with no min or max at the first and last date there is.
    const clamped = clampIso(next, min ?? FIRST_DATE, max ?? LAST_DATE);
    setFocusIso(clamped);
    if (shown === null || inWindow(clamped)) {
      focusButton(clamped);
      return;
    }
    // Out of the months shown, they move the least they can: the month of a day before them becomes
    // the left month, the month of a day after them the right one.
    pendingFocus.current = clamped;
    const month = isoMonthOf(clamped);
    setMonth(compareMonth(month, shown) < 0 ? month : addMonthsToMonth(month, 1 - monthCount));
  };

  const choose = (date: string) => {
    setFocusIso(date);
    if (unavailable(date) || locked(date)) return;
    if (!isRange) {
      picked.current = date;
      setValue(date);
      return;
    }
    // The first pick is the start; so is a pick before a start that came from the value.
    if (pending === null || (pending.restart && compareIso(date, pending.date) < 0)) {
      setPending({ date, restart: false });
      return;
    }
    const range: CalendarRange =
      compareIso(date, pending.date) < 0 ? [date, pending.date] : [pending.date, date];
    setPending(null);
    onComplete?.(range);
    // The range that is already chosen is not a change, as the date that is already chosen is not.
    if (committed?.[0] !== range[0] || committed[1] !== range[1]) {
      picked.current = range[0];
      setValue(range);
    }
  };

  // What is drawn as the range: while a start waits, the band from it to the day pointed at (or just
  // the start); otherwise the chosen range. The range that a new start replaces is not drawn. A day
  // that cannot end the range draws no band to it, and before a start that came from the value the
  // day pointed at is drawn alone, as the start that a press there makes.
  let band: CalendarRange | null = committed;
  if (pending !== null) {
    const reaching =
      pointed !== null && !unavailable(pointed) && !locked(pointed) ? pointed : pending.date;
    if (compareIso(reaching, pending.date) >= 0) band = [pending.date, reaching];
    else band = pending.restart ? [reaching, reaching] : [reaching, pending.date];
  }
  const pointAt = (date: string | null) => {
    if (isRange) setPointed(date);
  };
  // The pointer leaving a day hands the preview back to the day of this calendar that has the focus,
  // if there is one: not a day of another calendar on the page, which this one does not draw.
  const focusedDate = () => {
    const root = rootRef.current;
    const active = root?.ownerDocument.activeElement;
    return active && root.contains(active) && active.matches('button[data-date]')
      ? ((active as HTMLElement).dataset.date ?? null)
      : null;
  };

  // The left month a button leads to, or null where it stops. Each button stops only at its own end:
  // the previous one before the month of `min`, the next one when the right month would pass the
  // month of `max` (whole months compare as months, so a month with one day inside can be visited).
  // From a month outside the range, a controlled `month` or the month of a value, the other button
  // still leads back toward it. Past 0001-01 or 9999-12 there is no month ('10000-01').
  const stepTo = (delta: -1 | 1): string | null => {
    if (shown === null) return null;
    const month = addMonthsToMonth(shown, delta);
    // The month on the side the window moves to.
    const edge = delta < 0 ? month : addMonthsToMonth(month, monthCount - 1);
    if (!isIsoMonth(edge)) return null;
    const end = delta < 0 ? min : max;
    if (end !== undefined && compareMonth(edge, isoMonthOf(end)) === delta) return null;
    return month;
  };
  const step = (delta: -1 | 1) => {
    const month = stepTo(delta);
    if (month === null) return;
    // The focus stays on the button; the tab stop goes to where the rule puts it in the new months.
    setFocusIso(null);
    setMonth(month);
  };
  const stepDisabled = (delta: -1 | 1) => stepTo(delta) === null;

  // At an end a month button does nothing but keeps `aria-disabled` and its place in the Tab order: a
  // native `disabled` would drop the focus of a keyboard user who pressed it to get there (as in
  // Pagination).
  const previousButton = (
    <IconButton
      variant="ghost"
      size="sm"
      aria-label={labels?.previousMonth ?? 'Previous month'}
      aria-disabled={stepDisabled(-1) || undefined}
      onClick={() => step(-1)}
    >
      {PREVIOUS}
    </IconButton>
  );
  const nextButton = (
    <IconButton
      variant="ghost"
      size="sm"
      aria-label={labels?.nextMonth ?? 'Next month'}
      aria-disabled={stepDisabled(1) || undefined}
      onClick={() => step(1)}
    >
      {NEXT}
    </IconButton>
  );

  const title = (view: MonthView | null, id: string) => (
    <div id={id} className="flg-calendar-title" aria-live="polite">
      {view?.title ?? ''}
    </div>
  );

  // The days of the months beside are numbers, not buttons, and are never in the band: with two
  // months a date can be a number in one grid and a day in the other.
  const grid = (view: MonthView | null, titledBy: string) => (
    <table
      role="grid"
      aria-labelledby={titledBy}
      aria-multiselectable={isRange || undefined}
      className="flg-calendar-grid"
    >
      <thead>
        <tr>
          {view !== null &&
            weekdays?.short.map((name, index) => (
              <th key={index} scope="col" className="flg-calendar-weekday">
                <span aria-hidden="true">{name}</span>
                <span className="flg-visually-hidden">{weekdays.long[index]}</span>
              </th>
            ))}
        </tr>
      </thead>
      <tbody>
        {view?.rows.map((row) => (
          <tr key={row[0]?.date}>
            {row.map(({ date, inMonth }) => {
              const number = String(Number(date.slice(8)));
              if (!inMonth) {
                return (
                  <td key={date} role="gridcell" className="flg-calendar-cell">
                    <span
                      className="flg-calendar-day"
                      data-date={date}
                      data-outside=""
                      aria-hidden="true"
                    >
                      {number}
                    </span>
                  </td>
                );
              }
              // A locked day is drawn and read as one that cannot be chosen; the start never is.
              const off = unavailable(date) || (date !== pending?.date && locked(date));
              // Where the day is in the range that is drawn: an end, between the ends, or the
              // only day (a start with no end yet, or a range of one day).
              let place: 'start' | 'middle' | 'end' | 'single' | undefined;
              if (
                band !== null &&
                compareIso(date, band[0]) >= 0 &&
                compareIso(date, band[1]) <= 0
              ) {
                if (band[0] === band[1]) place = 'single';
                else place = date === band[0] ? 'start' : date === band[1] ? 'end' : 'middle';
              }
              // The round day: the date, or an end of the range. A day of the preview is not chosen
              // yet, so only the start that waits is announced as selected.
              const round = isRange ? place !== undefined && place !== 'middle' : single === date;
              const selected = isRange
                ? pending === null
                  ? place !== undefined
                  : date === pending.date
                : round;
              return (
                <td
                  key={date}
                  role="gridcell"
                  className="flg-calendar-cell"
                  aria-selected={selected || undefined}
                  data-chosen={round ? '' : undefined}
                  data-range={place}
                  data-preview={pending !== null && place !== undefined ? '' : undefined}
                >
                  <button
                    type="button"
                    className="flg-calendar-day"
                    data-date={date}
                    data-today={date === today ? '' : undefined}
                    tabIndex={date === focusDate ? 0 : -1}
                    aria-label={view.days.get(date)}
                    aria-current={date === today ? 'date' : undefined}
                    aria-disabled={off || undefined}
                    onFocus={() => {
                      setFocusIso(date);
                      pointAt(date);
                    }}
                    onBlur={() => pointAt(null)}
                    onMouseEnter={() => pointAt(date)}
                    onMouseLeave={() => pointAt(focusedDate())}
                    onClick={() => choose(date)}
                    onKeyDown={(event) => onDayKeyDown(event, date)}
                  >
                    {number}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    // The root only catches the Esc of the keys that go through the grid and the month buttons, which
    // are the controls; it is not a control itself.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={ref}
      className={clsx('flg-calendar', className)}
      data-mode={mode}
      data-months={monthCount === 2 ? '2' : undefined}
      onFocus={composeEventHandlers<FocusEvent<HTMLDivElement>>(onFocus, () => {
        // Focus entering a page that was left open past midnight reads the date again.
        if (!hasTodayProp) setClock(todayIso());
      })}
      onKeyDown={composeEventHandlers<KeyboardEvent<HTMLDivElement>>(onKeyDown, (event) => {
        // Esc between the two picks drops the start. It is stopped here so that a Dialog around the
        // calendar, which closes on Esc, stays open: the first Esc is the calendar's, the next is the
        // Dialog's. With no start to drop it is left alone, and so it is with a start that came from
        // the value, which the user did not pick: that Esc is the popup's around the calendar.
        if (event.key !== 'Escape' || hasModifier(event) || pending === null || pending.restart) {
          return;
        }
        event.preventDefault();
        setPending(null);
      })}
      {...props}
    >
      {monthCount === 1 ? (
        <>
          <div className="flg-calendar-header">
            {title(left, titleId)}
            {previousButton}
            {nextButton}
          </div>
          {grid(left, titleId)}
        </>
      ) : (
        // Two months as R1 draws them: the previous button before the first title, the next one after
        // the second. The Tab order is the order on screen, so with the tab stop in the right month
        // it goes previous, next, day.
        <div className="flg-calendar-months">
          <div className="flg-calendar-month">
            <div className="flg-calendar-header">
              {previousButton}
              {title(left, titleId)}
            </div>
            {grid(left, titleId)}
          </div>
          <div className="flg-calendar-month">
            <div className="flg-calendar-header">
              {title(right, secondTitleId)}
              {nextButton}
            </div>
            {grid(right, secondTitleId)}
          </div>
        </div>
      )}
    </div>
  );
});

/**
 * A month of days to choose one from, or two side by side, with the keys of the ARIA "date picker
 * dialog" grid. Dates are ISO strings (`'2026-11-14'`), never `Date`s, so no time zone moves a day.
 */
export const Calendar = CalendarView as ForwardRefExoticComponent<
  CalendarProps & RefAttributes<HTMLDivElement>
>;
