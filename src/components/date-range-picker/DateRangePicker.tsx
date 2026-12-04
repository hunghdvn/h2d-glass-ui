'use client';

import { clsx } from 'clsx';
import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, InputHTMLAttributes, KeyboardEvent } from 'react';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import { dataAttr } from '../../internal/data-attr';
import {
  addMonthsToMonth,
  compareIso,
  compareMonth,
  datePattern,
  formatDate,
  isoMonthOf,
  isUnavailable,
  parseDate,
  todayIso,
} from '../../internal/date';
import { checkedIso, checkedLimits, checkedRange } from '../../internal/date-props';
import {
  markAsFieldControl,
  useControlError,
  useFieldContext,
  useFieldProps,
} from '../../internal/field-context';
import { CalendarIcon } from '../../internal/icons';
import { joinIds } from '../../internal/join-ids';
import { mergeRefs } from '../../internal/merge-refs';
import { hasModifier, isComposing } from '../../internal/roving';
import { useAnnounce } from '../../internal/use-announce';
import { useControllableState } from '../../internal/use-controllable-state';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { useMediaQuery } from '../../internal/use-media-query';
import { isOpenKey, usePickerDialog } from '../../internal/use-picker-dialog';
import { usePopoverState } from '../../internal/use-popover-trigger';
import { useTypedEntry } from '../../internal/use-typed-entry';
import type {
  EntryReading,
  TypedEntry,
  UseTypedEntryOptions,
} from '../../internal/use-typed-entry';
import { useWriteOnCommit } from '../../internal/use-write-on-commit';
import { CalendarView } from '../calendar/Calendar';
import type { CalendarLabels, CalendarRange, PendingStart } from '../calendar/Calendar';
import type { DateRangePreset } from './presets';
import { PresetChips, PresetList, RangeFrame } from './range-parts';
import type { PresetItem } from './range-parts';
import { checkedDays, rangeAllowed, rangeLock, resolvePresets, sameRange } from './range-rules';
import type { RangeRules, ResolvedPreset } from './range-rules';

/** The words the DateRangePicker says itself, and the ones of its calendar; translate them with the page. */
export interface DateRangePickerLabels extends CalendarLabels {
  /** The name of the calendar button. Default `"Choose dates"`. */
  openCalendar?: string;
  /** The name of the calendar's dialog. Default `"Choose dates"`. */
  dialog?: string;
  /** The hidden name of the start input, after the name of the control. Default `"Start date"`. */
  start?: string;
  /** The hidden name of the end input, after the name of the control. Default `"End date"`. */
  end?: string;
  /** The name of the list of presets. Default `"Presets"`. */
  presets?: string;
  /** What is said of text that is no date. Default `"Invalid date"`. */
  invalidDate?: string;
  /**
   * What is said of a date outside `min` and `max`, one `isDateUnavailable` marks, or one that makes a
   * range the rules refuse. Default `"This date is not available"`.
   */
  unavailableDate?: string;
  /** What is said on the empty input of a range with one date, once the focus leaves. Default `"Enter both dates"`. */
  incompleteRange?: string;
}

export interface DateRangePickerProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'name'
> {
  /**
   * The chosen range, `['2026-11-17', '2026-11-21']`, the start not after the end; `null` is none.
   * Pass it with `onValueChange` to control it.
   */
  value?: CalendarRange | null;
  /** The chosen range at first, when `value` is not controlled. */
  defaultValue?: CalendarRange;
  /**
   * Called with the range the user chooses once it has both dates, typed or picked, or with `null`
   * when they empty both inputs. Not called while one date is missing, nor when the parent changes
   * `value`.
   */
  onValueChange?: (value: CalendarRange | null) => void;
  /** Whether the calendar is open. Pass it with `onOpenChange` to control it. */
  open?: boolean;
  /** Whether the calendar starts open, when `open` is not controlled. */
  defaultOpen?: boolean;
  /** Called with the new state whenever the calendar opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** The first date that can be chosen, `'YYYY-MM-DD'`. */
  min?: string;
  /** The last date that can be chosen, `'YYYY-MM-DD'`. */
  max?: string;
  /** Marks a date that cannot be chosen, for example a public holiday. */
  isDateUnavailable?: (date: string) => boolean;
  /** Lets a range hold a date `isDateUnavailable` marks (a holiday inside a leave). Default false. */
  allowsUnavailableInRange?: boolean;
  /** The fewest days a range has, both ends counted. */
  minDays?: number;
  /** The most days a range has, both ends counted. */
  maxDays?: number;
  /**
   * Ready-made ranges, offered beside the calendar (a row of chips on a narrow screen). A function
   * value is worked out from today each time the calendar opens; `dateRangePresets()` gives nine.
   */
  presets?: readonly DateRangePreset[];
  /** The day the week starts on, 0 (Sunday) to 6 (Saturday). Default 0, for every locale. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /**
   * BCP 47 locale of the text (its order of day, month and year, and its placeholder) and of the
   * calendar. Default `"en-US"`.
   */
  locale?: string;
  /**
   * The date to call today, `'YYYY-MM-DD'`. Without it today is read from the clock when the calendar
   * opens. Pass it in tests and demos so that nothing changes with the day they run.
   */
  today?: string;
  /** The name the start date is submitted under, in a hidden input. */
  startName?: string;
  /** The name the end date is submitted under, in a hidden input. */
  endName?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Marks the value as wrong. Inside a Field with an error this is already true. */
  invalid?: boolean;
  /** The words of the inputs, the button, the dialog, the presets, the calendar and the messages. */
  labels?: DateRangePickerLabels;
  /** On the element around the inputs. */
  className?: string;
  /** On the element around the inputs. */
  style?: CSSProperties;
}

/** The two inputs, by index: the start, the end. */
type End = 0 | 1;
const otherEnd = (i: End): End => (i === 0 ? 1 : 0);
/** What the two inputs stand for: a range, half of one, or none. */
type Ends = readonly [string | null, string | null];
/** Where the popup was opened from, and the day the focus goes to in it. */
interface Opening {
  input: End;
  focus: string | null;
}

const NO_ENDS: Ends = [null, null];
const NO_PRESETS: readonly ResolvedPreset[] = [];
const CALENDAR = <CalendarIcon />;
const NEVER = () => false;
// The picker writes both hidden inputs itself on Enter, in the order of the range.
const NO_WRITE = () => {};

/** The two dates in order. */
const ordered = (a: string, b: string): CalendarRange => (compareIso(a, b) <= 0 ? [a, b] : [b, a]);
const sameEnds = (a: Ends, b: Ends) => a[0] === b[0] && a[1] === b[1];
/** What the text of one input says on its own: a date, none (empty), or why it says neither. */
type Reading = { date: string | null } | { fault: 'invalid' | 'unavailable' };

/**
 * Two text inputs that read the start and the end of a range of dates typed in the order of their
 * locale, with a calendar button that opens two months side by side (and presets, when given), and two
 * hidden inputs that take the ISO dates to a form. Dates are ISO strings, never `Date`s. `ref` is the
 * start input; `className` and `style` go on the element around them.
 */
export const DateRangePicker = markAsFieldControl(
  forwardRef<HTMLInputElement, DateRangePickerProps>(function DateRangePicker(props, ref) {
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
      allowsUnavailableInRange = false,
      minDays: minDaysProp,
      maxDays: maxDaysProp,
      presets,
      weekStartsOn,
      locale = 'en-US',
      today: todayProp,
      startName,
      endName,
      size = 'md',
      invalid: invalidProp,
      labels,
      form,
      placeholder,
      className,
      style,
      id,
      required,
      disabled: disabledProp,
      readOnly = false,
      'aria-label': ariaLabel,
      'aria-labelledby': labelledBy,
      'aria-describedby': describedBy,
      'aria-invalid': ariaInvalid,
      onBlur,
      onChange,
      onFocus,
      onKeyDown,
      ...rest
    } = props;

    // A prop that cannot be read is left out, so a typo shows a picker without it, not none.
    const { min, max } = checkedLimits('DateRangePicker', minProp, maxProp);
    const todayGiven = checkedIso('DateRangePicker', 'today', todayProp);
    const { minDays, maxDays } = checkedDays(minDaysProp, maxDaysProp);
    const defaultRange = checkedRange('DateRangePicker', 'defaultValue', defaultValue) ?? null;
    const rules = useMemo<RangeRules>(
      () => ({ min, max, isDateUnavailable, allowsUnavailableInRange, minDays, maxDays }),
      [min, max, isDateUnavailable, allowsUnavailableInRange, minDays, maxDays],
    );

    const { announce, region } = useAnnounce();
    const field = useFieldContext();
    const [value, setValue, resetValue] = useControllableState<CalendarRange | null>({
      // `null` is a controlled picker without a range; `undefined` leaves the value to the picker.
      value:
        valueProp === undefined
          ? undefined
          : (checkedRange('DateRangePicker', 'value', valueProp) ?? null),
      defaultValue: defaultRange,
      onChange: onValueChange,
      name: 'DateRangePicker value',
    });
    const popover = usePopoverState<HTMLDivElement>({
      open: openProp,
      defaultOpen,
      onOpenChange,
      name: 'DateRangePicker open',
    });
    const { open, request, contentRef } = popover;

    // --- What the inputs stand for. A range with one date (or a whole one the parent has not taken
    // yet, or a date read beside text that says none) is a draft beside the value; without one they
    // stand for the value. A draft is only what the inputs show: nothing is submitted from it.
    const [draft, setDraft] = useState<Ends | null>(null);
    const ends: Ends = draft ?? value ?? NO_ENDS;
    // The start pressed in the calendar, waiting for the end; or the start of the value, waiting, when
    // the calendar was opened from the end input (`restart`). Only while the popup is open.
    const [pending, setPending] = useState<PendingStart | null>(null);
    const [opening, setOpening] = useState<Opening | null>(null);
    // The input that has the focus, for the accent bar while the popup is closed.
    const [focused, setFocused] = useState<End | null>(null);
    // The presets of this opening, and the one the keyboard is on in their column.
    const [resolved, setResolved] = useState<readonly ResolvedPreset[]>(NO_PRESETS);
    const [active, setActive] = useState<number | null>(null);

    // The ends and the value as handlers must see them: written at each commit, and at once by what
    // changes them, since one task can read twice (both inputs on opening).
    const endsRef = useRef<Ends>(ends);
    const valueRef = useRef(value);
    useWriteOnCommit(() => {
      endsRef.current = ends;
      valueRef.current = value;
    });
    // The empty input of a range with one date, once the user has left the control so (or pressed
    // Enter): it goes on saying so while it stays empty beside a date.
    const flagged = useRef<End | null>(null);
    // The value given to the parent in this task, before it renders: a range read twice in one task
    // (both inputs on opening, both judged again when the limits change) is given once.
    const givenThisTask = useRef<{ value: CalendarRange | null } | null>(null);

    const frameRef = useRef<HTMLDivElement>(null);
    const startRef = useRef<HTMLInputElement | null>(null);
    const endRef = useRef<HTMLInputElement | null>(null);
    const mergedRef = useMemo(() => mergeRefs(ref, startRef), [ref]);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const startHiddenRef = useRef<HTMLInputElement>(null);
    const endHiddenRef = useRef<HTMLInputElement>(null);
    const chipsRef = useRef<HTMLDivElement>(null);
    const inputOf = (i: End) => (i === 0 ? startRef : endRef).current;

    // A popup still open when the focus leaves the picker closes, and the focus stays where the user
    // sent it. It closes a task later, when the focus has arrived: while the `focusout` is dispatched
    // the document has no focused element, and a popup that closes then would send the focus back.
    const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(leaveTimer.current), []);
    const closeLater = () => {
      clearTimeout(leaveTimer.current);
      leaveTimer.current = setTimeout(() => request(false), 0);
    };
    // Set by a press on the button for the blur it brings (Safari does not focus a pressed button):
    // that blur is the mousedown's default action, in the same task.
    const pressingButton = useRef(false);
    const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(pressTimer.current), []);
    const markButtonPress = () => {
      pressingButton.current = true;
      clearTimeout(pressTimer.current);
      pressTimer.current = setTimeout(() => {
        pressingButton.current = false;
      }, 0);
    };

    const isInControl = (to: Node | null) =>
      to !== null &&
      !!(
        startRef.current?.contains(to) ||
        endRef.current?.contains(to) ||
        buttonRef.current?.contains(to) ||
        contentRef.current?.contains(to)
      );
    // Focus that went nowhere while the popup is open is a press in it that Safari does not focus, and
    // so is focus that goes nowhere while the button is pressed.
    const leaves = (to: Node | null) =>
      !isInControl(to) && (to !== null || (!open && !pressingButton.current));

    /** What the inputs hold from now, each showing its end: a draft beside the value, unless it is the value. */
    const holdEnds = (next: Ends) => {
      endsRef.current = next;
      setDraft(sameEnds(next, valueRef.current ?? NO_ENDS) ? null : next);
    };
    /**
     * Makes `next` the value, with one `onValueChange` for a range read twice in one task, and shows it
     * until the parent has had its say: a parent that refuses it never renders it, so a task later the
     * inputs go back to its own.
     */
    const give = (next: CalendarRange | null) => {
      const shown: Ends = next ?? [null, null];
      endsRef.current = shown;
      if (givenThisTask.current !== null && sameRange(next, givenThisTask.current.value)) return;
      if (sameRange(next, valueRef.current)) {
        setDraft(null);
        return;
      }
      const mark = { value: next };
      givenThisTask.current = mark;
      setDraft(shown);
      setValue(next);
      setTimeout(() => {
        if (givenThisTask.current === mark) givenThisTask.current = null;
        if (!sameRange(valueRef.current, next)) setDraft((was) => (was === shown ? null : was));
      }, 0);
    };
    /**
     * Two ends read from the inputs, their rules checked: two dates are the range, in order (typed
     * the wrong way round, they change places); none is `null`; one is a draft.
     */
    const commitEnds = ([first, last]: Ends) => {
      if (first !== null && last !== null) {
        flagged.current = null;
        give(ordered(first, last));
      } else if (first === null && last === null) {
        // The end said to be missing is no longer: the range is empty, not incomplete.
        const was = flagged.current;
        flagged.current = null;
        if (was !== null) entries[was].clearFault();
        give(null);
      } else holdEnds([first, last]);
    };
    /**
     * An input read on its own (left for the other input, read on opening, judged again when the
     * limits change) takes its date: with what the other input's text says now, it makes the range,
     * `null` or a draft. Beside text that says no date, or beside a new date that makes a range the
     * rules refuse (this date being the value's own, `readEnd` let it through), it waits in the draft,
     * unpaired, and the end that input held stays, so it keeps its text. Nothing is submitted from
     * that: Enter and leaving the control read both texts again, and say why (`settle`).
     */
    const commitEnd = (i: End, date: string | null) => {
      // The input said to be missing its date has one now.
      if (date !== null && flagged.current === i) flagged.current = null;
      const o = otherEnd(i);
      const other = readInput(o);
      if (
        'fault' in other ||
        (date !== null && other.date !== null && !pairAllowed(date, other.date))
      ) {
        const held = endsRef.current;
        holdEnds(i === 0 ? [date, held[1]] : [held[0], date]);
        return;
      }
      // This date was read against the other one: what that input said before is past.
      if (other.date !== null) entries[o].clearFault();
      commitEnds(i === 0 ? [date, other.date] : [other.date, date]);
    };

    const textOf = (date: string | null) => (date === null ? '' : formatDate(date, locale));
    /**
     * What `text` says in input `j` on its own: a date, none (empty), or why it says neither. The text
     * of the value's own end says that end, judged or not: a range the parent set before `min` moved
     * past it is submitted as it is, as the value of a DatePicker is.
     */
    const readAlone = (j: End, text: string): Reading => {
      if (text.trim() === '') return { date: null };
      const chosen = value?.[j] ?? null;
      if (chosen !== null && text === textOf(chosen)) return { date: chosen };
      const date = parseDate(text, locale);
      if (date === null) return { fault: 'invalid' };
      if (isUnavailable(date, rules)) return { fault: 'unavailable' };
      return { date };
    };
    /** What input `j` says now, read from its text as it stands: never a held end, never a past verdict. */
    const readInput = (j: End) => readAlone(j, entries[j].text);
    const dateIn = (j: End) => {
      const reading = readInput(j);
      return 'date' in reading ? reading.date : null;
    };
    /**
     * Two dates make a range the rules take, as the calendar locks the days that would not; the value
     * itself stands.
     */
    const pairAllowed = (a: string, b: string) => {
      const range = ordered(a, b);
      return sameRange(range, value) || rangeAllowed(range, rules);
    };
    /**
     * Whether input `j`'s date is the one a refused range is said on. The value's own end never is:
     * the range was refused for the new date beside it. With both new, it is said on the input the
     * user acted on (Enter in it, or left it), else on the end, and either agrees with `readEnd`.
     */
    const isNew = (j: End, date: string) => date !== value?.[j];
    // With the date the other input says, a new date must make a range the rules take; beside text
    // that says none, it is not paired yet. Read the same way when the limits change (or the fault
    // `settle` said), so what this says of a text is always what `settle` said of it.
    const readEnd =
      (i: End) =>
      (text: string): EntryReading<string> => {
        const alone = readAlone(i, text);
        if ('fault' in alone) return alone;
        const date = alone.date;
        const other = dateIn(otherEnd(i));
        if (date !== null && other !== null && isNew(i, date) && !pairAllowed(date, other)) {
          return { fault: 'unavailable' };
        }
        return { value: date };
      };
    const messages = {
      invalid: labels?.invalidDate ?? 'Invalid date',
      unavailable: labels?.unavailableDate ?? 'This date is not available',
      incomplete: labels?.incompleteRange ?? 'Enter both dates',
    };
    const reset = () => {
      resetValue(defaultRange);
      setDraft(null);
      setPending(null);
      flagged.current = null;
      request(false);
    };
    const entryOptions = (i: End): UseTypedEntryOptions<string> => ({
      value: ends[i],
      onCommit: (date) => commitEnd(i, date),
      textOf,
      read: readEnd(i),
      // A value that changes brings its text with it. A locale does not: it writes the text on screen
      // again in its words, typed or not, and keeps what was said of it (`settle`).
      syncKey: `${ends[i] ?? ''}`,
      retext: {
        key: locale,
        text: (text, was) => {
          const day = text.trim() === '' ? null : parseDate(text, was);
          return day === null ? text : formatDate(day, locale);
        },
      },
      limits: [min, max, isDateUnavailable, allowsUnavailableInRange, minDays, maxDays],
      messages,
      readOnly,
      inputRef: i === 0 ? startRef : endRef,
      writeHidden: NO_WRITE,
      announce,
      // The entry sees no focus that leaves the whole control: the picker reads both inputs then
      // (`handleBlur`). Not the other input: leaving the start for the end is leaving the start, whose
      // text is read (and the two dates change places when they must).
      isInside: (to) =>
        !!(
          inputOf(i)?.contains(to) ||
          buttonRef.current?.contains(to) ||
          contentRef.current?.contains(to) ||
          (!to && pressingButton.current)
        ),
      defaultValue: defaultRange?.[i] ?? null,
      controlled: valueProp !== undefined,
      onReset: reset,
      form,
      // Said to be missing its date, an empty input goes on saying so while the other one says a date.
      emptyFault: () =>
        flagged.current === i && dateIn(otherEnd(i)) !== null ? 'incomplete' : null,
      // What it holds can be a date of a draft, not one to take as it is: its text is read with what
      // the other input says, like any text (`readAlone` keeps the value's own text as it is).
      readsHeldText: true,
    });
    const startEntry = useTypedEntry<string>(entryOptions(0));
    const endEntry = useTypedEntry<string>(entryOptions(1));
    const entries = [startEntry, endEntry] as const;

    /**
     * Input `j` shows `date` with no message: written in its format now when it holds that date
     * already, else by the render that brings it (`syncKey`).
     */
    const show = (j: End, date: string | null) => {
      if (ends[j] === date) entries[j].commit(date);
      else entries[j].clearFault();
    };
    /** The input a refused range is said on (`isNew`). */
    const atFault = ([a, b]: CalendarRange, acted: End | null): End => {
      const new0 = isNew(0, a);
      if (new0 !== isNew(1, b)) return new0 ? 0 : 1;
      return acted ?? 1;
    };
    /**
     * Enter in either input (`enter`), and focus that leaves the whole control: both inputs are read
     * afresh from the text they show (no held end, no earlier verdict, no input remembered as the one
     * a date waits for), and the outcome is built from those two readings alone:
     * - text that does not read keeps its text and its message; a date beside it waits, unpaired;
     *   nothing is committed;
     * - a date beside an empty input: the range is incomplete, and the empty one says so;
     * - two empty inputs: the value is `null`;
     * - two dates: in order, judged by the rules, then the value; or refused, said on the input at
     *   fault.
     *
     * Invariant: at every submit path (Enter in either input, leaving the control, a calendar or preset
     * choice) the hidden inputs and `onValueChange` carry exactly the ordered, judged pair read from
     * the two texts on screen, or nothing is submitted and an input says why. Never a held date behind
     * text that does not read; never the old date of an end the user emptied. A new locale writes the
     * texts on screen again in its words and keeps every verdict (`retext`), so nothing that `settle`
     * has not read is submitted.
     *
     * Returns the ends Enter submits, or `null` when it must not submit.
     */
    const settle = (acted: End | null, enter: boolean): Ends | null => {
      const first = readInput(0);
      const last = readInput(1);
      if ('fault' in first || 'fault' in last) {
        flagged.current = null;
        const held = endsRef.current;
        const keep = (j: End, reading: Reading) => {
          if ('fault' in reading) {
            entries[j].refuse(reading.fault, enter);
            return held[j];
          }
          show(j, reading.date);
          return reading.date;
        };
        holdEnds([keep(0, first), keep(1, last)]);
        return null;
      }
      const a = first.date;
      const b = last.date;
      if (a === null && b === null) {
        show(0, null);
        show(1, null);
        commitEnds(NO_ENDS);
        return NO_ENDS;
      }
      if (a === null || b === null) {
        const empty: End = a === null ? 0 : 1;
        show(otherEnd(empty), a ?? b);
        holdEnds([a, b]);
        flagged.current = empty;
        entries[empty].refuse('incomplete', enter);
        return null;
      }
      if (!pairAllowed(a, b)) {
        const at = atFault([a, b], acted);
        flagged.current = null;
        entries[at].refuse('unavailable', enter);
        show(otherEnd(at), at === 0 ? b : a);
        const held = endsRef.current;
        holdEnds(at === 0 ? [held[0], b] : [a, held[1]]);
        return null;
      }
      const range = ordered(a, b);
      show(0, range[0]);
      show(1, range[1]);
      commitEnds(range);
      return range;
    };
    /** Focus that left the whole control (the inputs, the button, the popup): both inputs are read as one, and an open popup closes. */
    const leaveControl = (to: Node | null, from: End | null) => {
      if (!readOnly) settle(from, false);
      if (open && to) closeLater();
    };

    // --- The message: one at a time, the start's first; each input is invalid by its own.
    const message = startEntry.message ?? endEntry.message;
    const ownError = useControlError(message);
    const fieldProps = useFieldProps({
      id,
      invalid: invalidProp ?? (message === null ? undefined : true),
      required,
      disabled: disabledProp,
      'aria-describedby': joinIds(describedBy, ownError?.id),
      'aria-invalid': ariaInvalid,
    });
    const { invalid, disabled = false } = fieldProps;
    // The Field is invalid with this picker's own message too: then only the input that has it is.
    const invalidInput = (entry: TypedEntry<string>) =>
      ariaInvalid ??
      ((invalidProp ?? (entry.message !== null || (message === null && field?.invalid === true))) ||
        undefined);

    // A picker that becomes disabled while open closes, as a native control does.
    useIsoLayoutEffect(() => {
      if (disabled && open) request(false);
    }, [disabled, open, request]);

    // A value that changes (the parent's, or the one a draft became) ends the draft and its message.
    const valueKey = value === null ? '' : `${value[0]}|${value[1]}`;
    const seenValue = useRef(valueKey);
    useIsoLayoutEffect(() => {
      if (seenValue.current === valueKey) return;
      seenValue.current = valueKey;
      setDraft(null);
      // An empty end said to be missing may keep its text (empty) and so its `syncKey`, as when the
      // parent clears the value: what it said goes with the draft.
      for (const entry of entries) if (entry.fault === 'incomplete') entry.clearFault();
      flagged.current = null;
    }, [valueKey]);

    // --- Opening: the button, or Alt+ArrowDown in either input. The text that waits in both is read
    // first. Opened from the end input with a start, that start waits for the end the next press sets,
    // unless the rules refuse it (a range a rule has since moved past): the next press is a new start.
    const openFrom = useRef<End | null>(null);
    const beforeOpen = () => {
      const from = openFrom.current;
      openFrom.current = null;
      startEntry.readPending();
      endEntry.readPending();
      const [first, last] = endsRef.current;
      const fromEnd = from === 1 && first !== null;
      const waits = fromEnd && !isUnavailable(first, rules);
      setPending(waits ? { date: first, restart: true } : null);
      setOpening({ input: from ?? 0, focus: fromEnd ? (last ?? first) : first });
    };
    const dialog = usePickerDialog({
      popover,
      frameRef,
      restoreFocusTo: () => inputOf(opening?.input ?? 0),
      canOpen: !disabled && !readOnly,
      beforeOpen,
      today: { given: todayGiven, read: todayIso },
    });
    // A closed popup keeps nothing of its opening: no start waits, no row, no presets. An opening that
    // a controlling parent refused leaves none of them either.
    useIsoLayoutEffect(() => {
      if (open) return;
      focusInPopup.current = false;
      if (pending !== null) setPending(null);
      if (opening !== null) setOpening(null);
      if (active !== null) setActive(null);
      if (resolved !== NO_PRESETS) setResolved(NO_PRESETS);
    }, [open, pending, opening, active, resolved]);

    // The presets are worked out once per opening, from today: the list of the render that opened.
    const presetsRef = useRef(presets);
    useWriteOnCommit(() => {
      presetsRef.current = presets;
    });
    const today = dialog.today;
    useIsoLayoutEffect(() => {
      if (!open || today === null) return;
      const given = presetsRef.current;
      setResolved(
        given && given.length > 0 ? resolvePresets(given, today, weekStartsOn ?? 0) : NO_PRESETS,
      );
    }, [open, today, weekStartsOn]);
    const items = useMemo(
      () =>
        resolved.map(({ label, range }): PresetItem => ({
          label,
          range,
          selected: sameRange(range, value),
          locked: !rangeAllowed(range, rules),
        })),
      [resolved, value, rules],
    );

    // Two months from 640px, with the presets as a column beside them from 768px.
    const wideMatch = useMediaQuery('(min-width: 768px)', open);
    const mediumMatch = useMediaQuery('(min-width: 640px)', open);
    const layout = wideMatch ? 'wide' : mediumMatch ? 'medium' : 'phone';
    const months = layout === 'phone' ? 1 : 2;

    // Whether the popup has the focus: set as it comes in, cleared when it goes to an element outside
    // or the popup closes. Focus that goes nowhere leaves it set: the part that had it was removed, or
    // it was a press Safari does not focus, or another window took it (the element keeps it there).
    const focusInPopup = useRef(false);
    const popupBlur = (event: FocusEvent<HTMLDivElement>) => {
      const to = event.relatedTarget as Node | null;
      if (to !== null && !contentRef.current?.contains(to)) focusInPopup.current = false;
      partBlur(event);
    };
    // A resize that changes the layout while the popup has the focus replaces the parts that held it
    // (the months, the presets): the focus goes to the day with the tab stop, the day it was on when
    // that is still shown (the calendar keeps it in view), as when the popup opened.
    const seenLayout = useRef(layout);
    useIsoLayoutEffect(() => {
      if (seenLayout.current === layout) return;
      seenLayout.current = layout;
      const popup = contentRef.current;
      if (!open || !focusInPopup.current || !popup) return;
      const active = popup.ownerDocument.activeElement;
      if (active !== null && active !== popup.ownerDocument.body) return;
      popup
        .querySelector<HTMLElement>('button[data-date][tabindex="0"]')
        ?.focus({ preventScroll: true });
    }, [layout, open, contentRef]);

    const isLocked = useMemo(
      () => (pending === null ? NEVER : rangeLock(rules, pending.date, pending.restart)),
      [pending, rules],
    );
    // A start pressed in the calendar shows in the start input, and the end input empties (R1 (d)).
    // Only shown: what the inputs hold comes back when it is dropped.
    const shownStart = pending !== null && !pending.restart ? pending.date : null;
    const shownStartText = useMemo(
      () => (shownStart === null ? null : formatDate(shownStart, locale)),
      [shownStart, locale],
    );

    /**
     * The second press, or a preset: the range is the value (the same range again keeps it, with its
     * text written again), and the popup closes with the focus on the input that opened it.
     */
    const chooseRange = (range: CalendarRange) => {
      // A popup opened by `open` or `defaultOpen` can show while read-only; it changes nothing.
      if (readOnly) return;
      setPending(null);
      flagged.current = null;
      // Each input shows its end again, with no message: what the form submits. Its own end now, which
      // the chosen range replaces as it becomes the value; the parent's, if it refuses that range.
      startEntry.commit(ends[0]);
      endEntry.commit(ends[1]);
      setDraft(null);
      if (!sameRange(range, value)) setValue(range);
      inputOf(opening?.input ?? 0)?.focus({ preventScroll: true });
      request(false);
    };
    const applyPreset = (index: number) => {
      const item = items[index];
      if (item) chooseRange(item.range);
    };
    // Esc while a pressed start waits drops it wherever the focus is in the popup (the presets too, or
    // the calendar, which takes it first), and the popup stays open: the next Esc closes it. Beside a
    // start from the value, which the user did not press, Esc is the popup's.
    const handlePopupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Escape' || hasModifier(event) || event.defaultPrevented) return;
      if (pending === null || pending.restart) return;
      event.preventDefault();
      setPending(null);
    };

    // --- The inputs.
    const handleKeyDown = (i: End) => (event: KeyboardEvent<HTMLInputElement>) => {
      // Keys that pick or move through a composition belong to the input method.
      if (isComposing(event)) return;
      if (isOpenKey(event)) {
        openFrom.current = i;
        dialog.openKey(event);
        openFrom.current = null;
        return;
      }
      // Enter is the only key an entry answers, and here both inputs answer it as one (`settle`).
      // Enter with Ctrl, Alt or Meta held is Enter too: Firefox submits the form on any of them.
      if (event.key !== 'Enter' || readOnly) return;
      // Enter being the user's own act, what stops the submit is said at once, even when said before.
      const sent = settle(i, true);
      if (sent === null) {
        event.preventDefault();
        return;
      }
      // Spaces are no date, and the browser's `required` check counts them as one: they go from the
      // inputs now, before it checks, not when React renders.
      for (const input of [startRef.current, endRef.current]) {
        if (input && input.value !== '' && input.value.trim() === '') input.value = '';
      }
      // The form submits right after this keydown, perhaps before React has rendered the range into
      // the hidden inputs, so it goes there now, in order; a task later, when the submit has read
      // them, they are put back in step with the value, which a parent may have refused.
      writeHidden(sent);
      setTimeout(() => writeHidden(valueRef.current ?? NO_ENDS), 0);
    };
    const writeHidden = ([first, last]: Ends) => {
      if (startHiddenRef.current) startHiddenRef.current.value = first ?? '';
      if (endHiddenRef.current) endHiddenRef.current.value = last ?? '';
    };
    const handleFocus = (i: End) => () => {
      setFocused(i);
      // A start pressed in the calendar waits there only: the input the focus comes back to shows
      // what it holds.
      if (shownStart !== null) setPending(null);
    };
    const handleBlur = (i: End) => (event: FocusEvent<HTMLInputElement>) => {
      setFocused(null);
      const to = event.relatedTarget as Node | null;
      // Another window that takes the focus is no leaving.
      if (!to && !document.hasFocus()) return;
      // Leaving the whole control reads both inputs as one; leaving for the other input reads this one.
      if (leaves(to)) leaveControl(to, i);
      else entries[i].inputProps.onBlur(event);
    };
    // Leaving from the button or the popup is leaving the DateRangePicker too.
    const partBlur = (event: FocusEvent<HTMLElement>) => {
      const to = event.relatedTarget as Node | null;
      // Another window that takes the focus is no leaving.
      if (!to && !document.hasFocus()) return;
      if (leaves(to)) leaveControl(to, null);
    };

    // The accent bar is under the input whose end the next press on the calendar sets: while open, the
    // end once a start waits; while closed, the input with the focus (the end only after a start).
    let nextEnd: 'start' | 'end' | null = null;
    if (open) nextEnd = pending === null ? 'start' : 'end';
    else if (focused === 0) nextEnd = 'start';
    else if (focused === 1) nextEnd = ends[0] === null ? 'start' : 'end';

    // --- The names: the name of the control (the Field's label, the app's `aria-labelledby`, or its
    // `aria-label` written into a hidden span), then the hidden name of the end.
    const startNameId = useId();
    const endNameId = useId();
    const controlNameId = useId();
    const controlName = field?.labelId ?? labelledBy ?? (ariaLabel ? controlNameId : undefined);
    const pattern = useMemo(() => datePattern(locale), [locale]);
    const shared = {
      required: fieldProps.required,
      readOnly,
      form,
      placeholder: placeholder ?? pattern,
      'aria-describedby': fieldProps['aria-describedby'],
    };

    // The month on the left: the start's, moved the least that shows the day the focus goes to.
    let defaultMonth = ends[0] === null ? undefined : isoMonthOf(ends[0]);
    const focusDay = opening?.focus ?? null;
    if (defaultMonth !== undefined && focusDay !== null) {
      const focusMonth = isoMonthOf(focusDay);
      if (compareMonth(focusMonth, addMonthsToMonth(defaultMonth, months - 1)) > 0) {
        defaultMonth = addMonthsToMonth(focusMonth, 1 - months);
      }
    }

    const hasPresets = items.length > 0;
    const presetsLabel = labels?.presets ?? 'Presets';
    const presetsId = useId();

    // The hidden inputs render again only when what they hold changes. Enter writes the range it read
    // into them, and Chromium and WebKit submit after React has rendered that keydown: a render for
    // anything else (the draft Enter sets) would put the range of a parent that refuses it back
    // first. So they keep what Enter wrote until the task after, in every engine, as the hidden
    // input of a DatePicker does, which nothing renders in that keydown. `form` goes here too: a
    // picker outside its form submits the range there, beside the text.
    const startIso = value?.[0] ?? '';
    const endIso = value?.[1] ?? '';
    const startHidden = useMemo(
      () => (
        <input
          ref={startHiddenRef}
          type="hidden"
          name={startName}
          form={form}
          value={startIso}
          disabled={disabled}
        />
      ),
      [startName, form, startIso, disabled],
    );
    const endHidden = useMemo(
      () => (
        <input
          ref={endHiddenRef}
          type="hidden"
          name={endName}
          form={form}
          value={endIso}
          disabled={disabled}
        />
      ),
      [endName, form, endIso, disabled],
    );

    return (
      <div
        className={clsx('flg-date-picker flg-date-range-picker', className)}
        style={style}
        data-size={size}
        data-invalid={dataAttr(invalid)}
        data-disabled={dataAttr(disabled)}
      >
        <RangeFrame
          size={size}
          invalid={invalid}
          disabled={disabled}
          frameRef={frameRef}
          nextEnd={nextEnd}
          start={{
            ...rest,
            ...shared,
            ref: mergedRef,
            id: fieldProps.id,
            value: shownStartText ?? startEntry.inputProps.value,
            'aria-labelledby': joinIds(controlName, startNameId),
            'aria-invalid': invalidInput(startEntry),
            onChange: composeEventHandlers(onChange, startEntry.inputProps.onChange),
            onKeyDown: composeEventHandlers(onKeyDown, handleKeyDown(0)),
            onFocus: composeEventHandlers(onFocus, handleFocus(0)),
            onBlur: composeEventHandlers(onBlur, handleBlur(0)),
          }}
          end={{
            ...shared,
            ref: endRef,
            value: shownStart === null ? endEntry.inputProps.value : '',
            'aria-labelledby': joinIds(controlName, endNameId),
            'aria-invalid': invalidInput(endEntry),
            onChange: endEntry.inputProps.onChange,
            onKeyDown: handleKeyDown(1),
            onFocus: handleFocus(1),
            onBlur: handleBlur(1),
          }}
          button={{
            ref: buttonRef,
            'aria-label': labels?.openCalendar ?? 'Choose dates',
            ...dialog.button,
            'aria-disabled': readOnly || undefined,
            onBlur: partBlur,
            onMouseDown: markButtonPress,
            children: CALENDAR,
          }}
        />
        <span id={startNameId} className="flg-visually-hidden">
          {labels?.start ?? 'Start date'}
        </span>
        <span id={endNameId} className="flg-visually-hidden">
          {labels?.end ?? 'End date'}
        </span>
        {controlName === controlNameId ? (
          <span id={controlNameId} className="flg-visually-hidden">
            {ariaLabel}
          </span>
        ) : null}
        {startHidden}
        {endHidden}
        {/* The keys and presses are the calendar's and the presets'; the popup (a dialog, by
            `dialog.popup`) sees the focus come and go, and an Esc that drops a start. */}
        {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
        <div
          {...dialog.popup}
          aria-label={labels?.dialog ?? 'Choose dates'}
          className="flg-surface flg-date-picker-popup flg-date-range-popup"
          data-layout={layout}
          onFocus={() => {
            focusInPopup.current = true;
          }}
          onBlur={popupBlur}
          onKeyDown={handlePopupKeyDown}
        >
          {open ? (
            <>
              {hasPresets && layout === 'wide' ? (
                <PresetList
                  id={presetsId}
                  label={presetsLabel}
                  items={items}
                  active={active}
                  onActive={setActive}
                  onChoose={applyPreset}
                />
              ) : null}
              {hasPresets && layout !== 'wide' ? (
                <PresetChips
                  label={presetsLabel}
                  items={items}
                  onChoose={applyPreset}
                  rowRef={chipsRef}
                />
              ) : null}
              {hasPresets && layout === 'wide' ? (
                <div className="flg-divider" data-orientation="vertical" aria-hidden="true" />
              ) : null}
              <CalendarView
                mode="range"
                value={value}
                pending={pending}
                // A popup open while read-only takes no press: no start waits in it.
                onPendingChange={(next) => {
                  if (next === null || !readOnly) setPending(next);
                }}
                isLocked={isLocked}
                onComplete={chooseRange}
                defaultFocus={focusDay ?? undefined}
                defaultMonth={defaultMonth}
                numberOfMonths={months}
                min={min}
                max={max}
                isDateUnavailable={isDateUnavailable}
                weekStartsOn={weekStartsOn}
                locale={locale}
                today={today ?? undefined}
                labels={labels}
              />
            </>
          ) : null}
        </div>
        {ownError ? (
          <p id={ownError.id} className="flg-field-error">
            {ownError.message}
          </p>
        ) : null}
        {region}
      </div>
    );
  }),
);
