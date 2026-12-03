'use client';

import { clsx } from 'clsx';
import { forwardRef, useId, useMemo, useRef, useState } from 'react';
import type {
  CSSProperties,
  InputHTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from 'react';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import {
  checkedInstant,
  checkedIso,
  checkedLimits,
  checkedTimeOptions,
} from '../../internal/date-props';
import { markAsFieldControl } from '../../internal/field-context';
import { CalendarIcon } from '../../internal/icons';
import { PickerFrame } from '../../internal/picker-frame';
import { hasModifier, isComposing } from '../../internal/roving';
import { hourCycleOf, nearestSlot, secondsToTime, timeToSeconds } from '../../internal/time';
import type { HourCycle, TimePrecision } from '../../internal/time';
import { useFloating } from '../../internal/use-floating';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { usePickerField } from '../../internal/use-picker-field';
import { usePopover } from '../../internal/use-popover';
import { useTriggerPress } from '../../internal/use-popover-trigger';
import { useMachineTimeZone } from '../../internal/use-time-zone';
import { devWarn } from '../../internal/warn';
import {
  dayInZone,
  instantOf,
  isTimeZone,
  parseInstant,
  toIsoInstant,
  todayIn,
  wallClockOf,
  type WallClock,
} from '../../internal/zone';
import { Calendar } from '../calendar/Calendar';
import type { CalendarLabels } from '../calendar/Calendar';
import { TimeList, centerRow, revealRow, timeOptionId } from '../time-picker/time-list';
import {
  clampInstant,
  dateTimePattern,
  daySlots,
  instantText,
  readDateTimeText,
} from './date-time';

/** The words the DateTimePicker says itself, and the ones of its calendar; translate them with the page. */
export interface DateTimePickerLabels extends CalendarLabels {
  /** The name of the button. Default `"Choose date and time"`. */
  openPicker?: string;
  /** The name of the popup. Default `"Choose date and time"`. */
  dialog?: string;
  /** The title and the name of the column of times. Default `"Time"`. */
  time?: string;
  /** What is said of text that is no date and time. Default `"Invalid date"`. */
  invalidDate?: string;
  /** What is said of an instant outside `min` and `max`, or on a day `isDateUnavailable` marks. Default `"This date is not available"`. */
  unavailableDate?: string;
}

export interface DateTimePickerProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'step'
> {
  /**
   * The chosen instant, an ISO 8601 date-time with an offset (`'2026-11-14T07:30:00.000Z'`,
   * `'2026-11-14T14:30+07:00'`); `null` is none. Pass it with `onValueChange` to control it.
   */
  value?: string | null;
  /** The chosen instant at first, when `value` is not controlled. */
  defaultValue?: string;
  /**
   * Called with the instant the user chooses, typed or picked, written in UTC as `toISOString` writes
   * it, or `null` when they empty the text. Not called when the parent changes `value`.
   */
  onValueChange?: (value: string | null) => void;
  /** Whether the popup is open. Pass it with `onOpenChange` to control it. */
  open?: boolean;
  /** Whether the popup starts open, when `open` is not controlled. */
  defaultOpen?: boolean;
  /** Called with the new state whenever the popup opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** The first instant that can be chosen, an ISO 8601 date-time with an offset. */
  min?: string;
  /** The last instant that can be chosen, an ISO 8601 date-time with an offset. */
  max?: string;
  /** Marks a day that cannot be chosen; it gets the day in `timeZone`, `'YYYY-MM-DD'`. */
  isDateUnavailable?: (date: string) => boolean;
  /**
   * The IANA time zone the text, the calendar and the times are in (`"Asia/Ho_Chi_Minh"`). Without it
   * the zone of the device is read once the page is in the browser, so pass it when the page is
   * rendered on a server: until then the text is empty.
   */
  timeZone?: string;
  /** The minutes between the times of the column, a whole number from 1 to 1440. Default 30. */
  step?: number;
  /** `'h12'` writes a day period (AM, PM); `'h23'` does not. Default: the one of the locale. */
  hourCycle?: HourCycle;
  /** `'second'` reads and writes seconds as well. The column still has a row for each minute. Default `'minute'`. */
  precision?: TimePrecision;
  /** The day the week starts on, 0 (Sunday) to 6 (Saturday). Default 0, for every locale. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** BCP 47 locale of the text and of the calendar. Default `"en-US"`. */
  locale?: string;
  /**
   * The day to call today in `timeZone`, `'YYYY-MM-DD'`. Without it today is read from the clock when
   * the popup opens. Pass it in tests and demos so that nothing changes with the day they run.
   */
  today?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Shown before the text, as an Input's: for example an icon or a small button. Decorative unless it is interactive. */
  startContent?: ReactNode;
  /** Marks the value as wrong. Inside a Field with an error this is already true. */
  invalid?: boolean;
  /** The words of the button, the popup, the column, the calendar and the messages. */
  labels?: DateTimePickerLabels;
  /** On the element around the input. */
  className?: string;
  /** On the element around the input. */
  style?: CSSProperties;
}

const CALENDAR = <CalendarIcon />;
const NO_SLOTS: readonly string[] = [];
// Every time the column lists can be chosen: the ones out of reach are left out of it.
const NEVER = () => false;

/** `value` as it is, or undefined with a warning that names the prop when it is not an instant. */
const checked = (name: string, value: string | null | undefined) =>
  checkedInstant('DateTimePicker', name, value);

/** The instant of a value the picker holds: each one is a text `parseInstant` reads. */
const msOf = (instant: string) => parseInstant(instant)!;

/**
 * What the hidden input holds: the instant in UTC, whatever offset and seconds the value is written
 * with, so a form always gets the same text for the same instant (spec phase 7 §3.7). The value
 * itself is kept as it is.
 */
const hiddenText = (instant: string | null) =>
  instant === null ? '' : (toIsoInstant(msOf(instant)) ?? '');

/**
 * The zone of the picker. Every function of `zone.ts` throws for a zone `Intl` does not know, so only
 * one `isTimeZone` accepts gets past here, or the machine's, which is `undefined` on the server and in
 * the render that hydrates.
 */
function zoneOf(given: string | undefined, machine: string | undefined): string | undefined {
  if (given === undefined) return machine;
  if (isTimeZone(given)) return given;
  devWarn(
    '<DateTimePicker> timeZone is not a time zone Intl knows; the zone of the device is used.',
  );
  return machine;
}

/** The row of a time in `rows`: its own, else the nearest one; the first without a time. */
const rowFor = (rows: readonly string[], time: string | null): string | null =>
  (time === null ? rows[0] : rows[nearestSlot(rows, time)]) ?? null;

/**
 * A text input that reads a date and a time typed in the way of its locale, in a time zone, with a
 * button that opens a calendar and a column of times under it, and a hidden input that takes the
 * instant to a form in UTC. Values are ISO strings with an offset, never `Date`s. `ref` is the text
 * input; `className` and `style` go on the element around it.
 */
export const DateTimePicker = markAsFieldControl(
  forwardRef<HTMLInputElement, DateTimePickerProps>(function DateTimePicker(props, ref) {
    const {
      value: valueProp,
      defaultValue,
      onValueChange,
      open: openProp,
      defaultOpen = false,
      onOpenChange,
      min: minProp,
      max: maxProp,
      isDateUnavailable,
      timeZone,
      step: stepProp = 30,
      hourCycle: hourCycleProp,
      precision: precisionProp = 'minute',
      weekStartsOn,
      locale = 'en-US',
      today: todayProp,
      size = 'md',
      startContent,
      invalid: invalidProp,
      labels,
      name,
      form,
      placeholder,
      className,
      style,
      id,
      required,
      disabled: disabledProp,
      readOnly = false,
      'aria-describedby': describedBy,
      'aria-invalid': ariaInvalid,
      onBlur,
      onChange,
      onKeyDown,
      ...rest
    } = props;

    // A prop that makes no sense is replaced by its default, with a warning that says which.
    const {
      step,
      precision,
      hourCycle: hourCycleGiven,
    } = checkedTimeOptions('DateTimePicker', {
      step: stepProp,
      hourCycle: hourCycleProp,
      precision: precisionProp,
    });
    const hourCycle = hourCycleOf(locale, hourCycleGiven);
    const options = { hourCycle, precision };

    // The zone every text, day and time is in; `undefined` until it is known (spec phase 7 §3.8). The
    // machine's is read only when `timeZone` does not name one.
    const machine = useMachineTimeZone(!isTimeZone(timeZone));
    const zone = zoneOf(timeZone, machine);

    // An instant that cannot be read is left out, so a typo shows a picker without it, not none.
    const { min, max } = checkedLimits('DateTimePicker', minProp, maxProp, 'instant');
    const minMs = min === undefined ? undefined : msOf(min);
    const maxMs = max === undefined ? undefined : msOf(max);
    const todayGiven = checkedIso('DateTimePicker', 'today', todayProp);
    const defaultInstant = checked('defaultValue', defaultValue) ?? null;

    /** An instant outside `min` and `max`, or on a day `isDateUnavailable` marks in `at`. */
    const unavailableAt = (ms: number, at: string) => {
      if ((minMs !== undefined && ms < minMs) || (maxMs !== undefined && ms > maxMs)) return true;
      const date = dayInZone(ms, at);
      return date !== null && isDateUnavailable?.(date) === true;
    };
    const {
      value,
      open,
      request,
      report,
      contentRef,
      pendingToggle,
      frameRef,
      inputRef,
      mergedRef,
      buttonRef,
      hiddenRef,
      entry,
      ownError,
      fieldProps,
      invalid,
      disabled,
      region,
      markButtonPress,
      popupBlur,
    } = usePickerField<string>({
      name: 'DateTimePicker',
      ref,
      // `null` is a controlled picker without an instant; `undefined` leaves the value to the picker.
      value: valueProp === undefined ? undefined : (checked('value', valueProp) ?? null),
      defaultValue: defaultInstant,
      onValueChange,
      open: openProp,
      defaultOpen,
      onOpenChange,
      entry: {
        // One instant written two ways ('+07:00' and 'Z', with milliseconds or without) is one value.
        equals: (a, b) => parseInstant(a) === parseInstant(b),
        // No text while the zone is not known: the server and the render that hydrates write none.
        textOf: (instant) =>
          instant === null || zone === undefined
            ? ''
            : instantText(msOf(instant), zone, locale, options),
        // The text of the value it holds is the entry's to read; this is any other text.
        read: (text) => {
          if (zone === undefined) return { fault: 'invalid' };
          const wall = readDateTimeText(text, locale, { precision });
          if (wall === null) return { fault: 'invalid' };
          const instant = toIsoInstant(instantOf(wall.date, wall.time, zone));
          if (instant === null) return { fault: 'invalid' };
          return unavailableAt(msOf(instant), zone) ? { fault: 'unavailable' } : { value: instant };
        },
        // What else writes the text: the locale, the zone, the hour cycle and the precision.
        syncKey: `${locale}|${zone ?? ''}|${hourCycle}|${precision}`,
        limits: [min, max, isDateUnavailable],
        messages: {
          invalid: labels?.invalidDate ?? 'Invalid date',
          unavailable: labels?.unavailableDate ?? 'This date is not available',
        },
      },
      hiddenText,
      readOnly,
      form,
      field: {
        id,
        invalid: invalidProp,
        required,
        disabled: disabledProp,
        'aria-describedby': describedBy,
        'aria-invalid': ariaInvalid,
      },
      // A form reset closes the popup.
      closesOnReset: true,
    });
    const popupId = useId();
    const titleId = useId();
    const listId = useId();
    const listRef = useRef<HTMLDivElement>(null);

    // The value on the clocks of the zone: its day is the one of the calendar and of the column, and
    // its time is the one checked there.
    const wall = value === null || zone === undefined ? null : wallClockOf(msOf(value), zone);
    const heldTime = wall?.time ?? null;

    // Today in the zone, read when the popup opens: the calendar would read the machine's own day, and
    // only after it mounts, which is after the focus should have gone into its grid.
    const [clock, setClock] = useState<string | null>(null);
    useIsoLayoutEffect(() => {
      if (open && todayGiven === undefined && zone !== undefined) setClock(todayIn(zone));
    }, [open, todayGiven, zone]);
    const today = todayGiven ?? clock;

    // --- The column: the times of the chosen day (else today) in the zone. `Intl` is asked about each
    // day, and about each time on a day the clocks change, so they are counted again only when what
    // they depend on changes.
    const day = wall?.date ?? today;
    const listed = useMemo(
      () =>
        open && zone !== undefined && day !== null
          ? daySlots(day, zone, { step, min: minMs, max: maxMs })
          : NO_SLOTS,
      [open, day, zone, step, minMs, maxMs],
    );
    // None on a day `isDateUnavailable` marks, where each would be a locked day.
    const slots = day !== null && isDateUnavailable?.(day) === true ? NO_SLOTS : listed;
    const slotsKey = useMemo(() => slots.join(), [slots]);

    // The row the keyboard is on, by its time, so it survives a change of rows. There is one only
    // while the column has the focus.
    const [active, setActive] = useState<string | null>(null);
    useIsoLayoutEffect(() => {
      if (active !== null && !slots.includes(active)) setActive(null);
    }, [slotsKey, active]);
    // A closed popup has no row, so none waits for an opening through `open` later.
    useIsoLayoutEffect(() => {
      if (!open && active !== null) setActive(null);
    }, [open, active]);
    const current = open && active !== null && slots.includes(active) ? active : null;

    // --- Opening: the button, or Alt+ArrowDown. The text that waits is read first, so the calendar
    // opens on its month (text that cannot be read leaves the month of the value, or today's).
    const openPicker = () => {
      // Before the zone is known (before hydration) there is nothing to show.
      if (disabled || readOnly || zone === undefined) return;
      // Text that cannot be read is not judged here: the user has not left it.
      entry.readPending();
      request(true);
    };
    // A press on the button light-dismisses an open popup before the click arrives: it closes it.
    const press = useTriggerPress(open, (wasOpen) => {
      if (wasOpen) request(false);
      else openPicker();
    });

    // The day that has the tab stop, which is where the focus goes: the chosen day, else today.
    const focusGrid = () => {
      const target = contentRef.current?.querySelector<HTMLElement>(
        'button[data-date][tabindex="0"]',
      );
      target?.focus({ preventScroll: true });
      return target != null;
    };
    // The column opens on the checked row (else the nearest to the value) in its middle, moved to the
    // nearest whole row at its top, as D1 draws it; without a value, at its top.
    const placeColumn = () => {
      const list = listRef.current;
      if (!list) return false;
      const slot = heldTime === null ? null : rowFor(slots, heldTime);
      if (slot === null) {
        list.scrollTop = 0;
        return true;
      }
      centerRow(list, slot);
      // The browser keeps it in the scroll range.
      const height = list.querySelector<HTMLElement>('[data-time]')?.offsetHeight ?? 0;
      if (height > 0) list.scrollTop = Math.round(list.scrollTop / height) * height;
      return true;
    };
    // Set when the popup showed before what goes in it was drawn: before the zone was known, or (the
    // grid) with no value and no `today` yet. The render that brings them finishes the job.
    const focusWanted = useRef(false);
    const columnWanted = useRef(false);
    useIsoLayoutEffect(() => {
      if (!open) {
        focusWanted.current = false;
        columnWanted.current = false;
        return;
      }
      if (focusWanted.current && focusGrid()) focusWanted.current = false;
      if (columnWanted.current && placeColumn()) columnWanted.current = false;
      // The grid and the column appear with the clock and the zone; the open state resets the flags.
    }, [open, clock, zone]);

    // A press on the input while the popup is open light-dismisses it too, and focus goes back to
    // the input, which is `restoreFocusTo`: nothing else to do for it here.
    usePopover(contentRef, {
      open,
      onOpenChange: report,
      pendingToggle,
      restoreFocusTo: () => inputRef.current,
      onShown: () => {
        focusWanted.current = !focusGrid();
        columnWanted.current = !placeColumn();
      },
    });
    useFloating({
      open,
      reference: () => frameRef.current,
      floating: contentRef,
      side: 'bottom',
      align: 'start',
      offset: 6,
    });

    // --- The text. Alt+ArrowDown opens the popup; the other keys are the entry's.
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      // Keys that pick or move through a composition belong to the input method.
      if (isComposing(event)) return;
      if (event.key === 'ArrowDown' && event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        if (!open) openPicker();
      } else entry.inputProps.onKeyDown(event);
    };

    // --- A day pressed (or Enter, Space on it) takes the time the value has, and the popup stays
    // open for the time. The keyboard row goes to the new time, the nearest among the times of its
    // day: in the render after, with the rows of that day, which are counted once, there. A value
    // the parent did not take leaves the column on its day, and nothing to move to.
    const revealWanted = useRef<WallClock | null>(null);
    useIsoLayoutEffect(() => {
      const wanted = revealWanted.current;
      revealWanted.current = null;
      if (wanted === null || wanted.date !== day) return;
      const slot = rowFor(slots, wanted.time);
      setActive(slot);
      if (slot !== null && listRef.current) revealRow(listRef.current, slot);
    });
    // The Calendar reports only a change of value; a press on the chosen day keeps it and moves on to
    // the column all the same. A day that cannot be chosen is `aria-disabled`, and a press on it does
    // nothing.
    const handlePopupClick = (event: MouseEvent<HTMLDivElement>) => {
      const target = (event.target as Element).closest<HTMLElement>('button[data-date]');
      const date = target?.dataset.date;
      if (!date || target.getAttribute('aria-disabled') === 'true') return;
      // A popup opened by `open` or `defaultOpen` can show while read-only; a day pressed in it
      // changes nothing, as typing does not.
      if (readOnly || zone === undefined) return;
      // The day of the value keeps the value as it is: built again from its clocks it could be another
      // instant (the first of an hour the clocks show twice, seconds cut at minute precision, a time
      // before `min` moved in). The focus goes on to the column all the same.
      if (wall !== null && date === wall.date) {
        moveTo(rowFor(slots, wall.time));
        listRef.current?.focus({ preventScroll: true });
        return;
      }
      // No time is midnight; seconds go at minute precision. A time that falls out of `min` and `max`
      // (the day of `min`, a time before it) moves to the nearest one inside.
      const time = heldTime === null ? '00:00' : secondsToTime(timeToSeconds(heldTime), precision);
      const ms = clampInstant(instantOf(date, time, zone), { min: minMs, max: maxMs, precision });
      const instant = ms === null ? null : toIsoInstant(ms);
      if (ms === null || instant === null) return;
      // `min` in the last minute of the day, rounded up, is the next day: one not pressed, and one
      // `isDateUnavailable` has not been asked about. The press does nothing.
      const landed = wallClockOf(ms, zone);
      if (landed === null || landed.date !== date) return;
      entry.commit(instant);
      revealWanted.current = landed;
      listRef.current?.focus({ preventScroll: true });
    };

    // --- The column.
    const chooseTime = (slot: string) => {
      // A popup opened by `open` or `defaultOpen` can show while read-only; a time chosen in it
      // changes nothing, as typing does not.
      if (readOnly || zone === undefined || day === null) return;
      // The checked row keeps the instant held: in an hour the clocks show twice, `instantOf` gives
      // the first, and the value may be the second.
      const held =
        wall !== null && day === wall.date && timeToSeconds(slot) === timeToSeconds(wall.time);
      const instant = held
        ? value
        : toIsoInstant(instantOf(day, precision === 'second' ? `${slot}:00` : slot, zone));
      if (instant === null) return;
      entry.commit(instant);
      inputRef.current?.focus({ preventScroll: true });
      request(false);
    };
    const moveTo = (slot: string | null) => {
      if (slot === null) return;
      setActive(slot);
      if (listRef.current) revealRow(listRef.current, slot);
    };
    const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
      const { key } = event;
      // Enter with Ctrl, Alt or Meta held is Enter, as in the input.
      if (key === 'Enter' || (key === ' ' && !hasModifier(event))) {
        event.preventDefault();
        if (current !== null) chooseTime(current);
        return;
      }
      if (hasModifier(event)) return;
      const at = current === null ? -1 : slots.indexOf(current);
      let next: string | null;
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        next =
          at < 0
            ? rowFor(slots, heldTime)
            : (slots[
                Math.min(Math.max(at + (key === 'ArrowDown' ? 1 : -1), 0), slots.length - 1)
              ] ?? null);
      } else if (key === 'Home') next = slots[0] ?? null;
      else if (key === 'End') next = slots[slots.length - 1] ?? null;
      // Esc and Tab are the browser's: it closes the popup, and moves the focus on.
      else return;
      event.preventDefault();
      moveTo(next);
    };

    return (
      <PickerFrame
        className={clsx('flg-date-time-picker', className)}
        style={style}
        size={size}
        invalid={invalid}
        disabled={disabled}
        frameRef={frameRef}
        startContent={startContent}
        input={{
          ...rest,
          ref: mergedRef,
          id: fieldProps.id,
          placeholder: placeholder ?? dateTimePattern(locale, options),
          value: entry.inputProps.value,
          required: fieldProps.required,
          readOnly,
          'aria-describedby': fieldProps['aria-describedby'],
          'aria-invalid': fieldProps['aria-invalid'],
          onChange: composeEventHandlers(onChange, entry.inputProps.onChange),
          onKeyDown: composeEventHandlers(onKeyDown, handleKeyDown),
          onBlur: composeEventHandlers(onBlur, entry.inputProps.onBlur),
        }}
        button={{
          ref: buttonRef,
          'aria-label': labels?.openPicker ?? 'Choose date and time',
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-controls': popupId,
          'aria-disabled': readOnly || undefined,
          // Leaving from the button is leaving the DateTimePicker too: a user who types and tabs past
          // the button has left it.
          onBlur: entry.inputProps.onBlur,
          onPointerDown: press.onPointerDown,
          onMouseDown: markButtonPress,
          onPointerCancel: press.onPointerCancel,
          onClick: press.onClick,
          children: CALENDAR,
        }}
        hiddenRef={hiddenRef}
        name={name}
        form={form}
        hiddenValue={hiddenText(value)}
        error={ownError}
        region={region}
      >
        {/* The click is a day's, a button of the Calendar inside; its keys are the Calendar's. */}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
        <div
          ref={contentRef}
          popover="auto"
          role="dialog"
          id={popupId}
          aria-label={labels?.dialog ?? 'Choose date and time'}
          className="flg-surface flg-date-picker-popup flg-date-time-picker-popup"
          onClick={handlePopupClick}
          onBlur={popupBlur}
        >
          {open && zone !== undefined ? (
            <>
              <Calendar
                value={wall?.date ?? null}
                min={minMs === undefined ? undefined : (dayInZone(minMs, zone) ?? undefined)}
                max={maxMs === undefined ? undefined : (dayInZone(maxMs, zone) ?? undefined)}
                isDateUnavailable={isDateUnavailable}
                weekStartsOn={weekStartsOn}
                locale={locale}
                today={today ?? undefined}
                labels={labels}
              />
              <div className="flg-divider" data-orientation="vertical" aria-hidden="true" />
              <div className="flg-time-column">
                <div className="flg-time-column-title" id={titleId}>
                  {labels?.time ?? 'Time'}
                </div>
                <TimeList
                  ref={listRef}
                  id={listId}
                  variant="column"
                  // The column is a Tab stop after the grid, and keeps the focus: its keys move the
                  // keyboard row, which it points at.
                  tabIndex={0}
                  aria-labelledby={titleId}
                  aria-activedescendant={
                    current === null ? undefined : timeOptionId(listId, current)
                  }
                  slots={slots}
                  value={heldTime}
                  active={current}
                  locale={locale}
                  hourCycle={hourCycle}
                  isUnavailable={NEVER}
                  onChoose={chooseTime}
                  onFocus={() => setActive((row) => row ?? rowFor(slots, heldTime))}
                  onBlur={() => setActive(null)}
                  onKeyDown={handleListKeyDown}
                />
              </div>
            </>
          ) : null}
        </div>
      </PickerFrame>
    );
  }),
);
