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
import { isComposing } from '../../internal/roving';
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
    // yet) is a draft beside the value; without one they stand for the value.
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

    // The ends and the value as handlers must see them: written at each commit, and by `commitEnd` at
    // once, since both inputs are read in one leave and the second reads what the first committed.
    const endsRef = useRef<Ends>(ends);
    const valueRef = useRef(value);
    useWriteOnCommit(() => {
      endsRef.current = ends;
      valueRef.current = value;
    });
    // The empty end of a range with one date, once the user has left it so (or pressed Enter on it).
    const flagged = useRef<End | null>(null);
    // The input whose date was read beside one that keeps text it could not read: the date waits in
    // the draft, unpaired, until that text is read.
    // Invariant: `waiting !== null` means the draft is unpaired (perhaps reversed, its rules unchecked)
    // and must be read again before anything is submitted.
    const waiting = useRef<End | null>(null);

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
    // Focus that went nowhere while the popup is open is a press in it that Safari does not focus.
    const leaves = (to: Node | null) => !isInControl(to) && (to !== null || !open);

    /**
     * An input read as a date (or emptied) becomes that end of the range: a range with both is the
     * value, in order, once the rules take it; with both empty the value is `null`; with one, a draft.
     */
    const commitEnd = (i: End, date: string | null) => {
      const held = endsRef.current;
      const next: Ends = i === 0 ? [date, held[1]] : [held[0], date];
      const unchanged = next[0] === held[0] && next[1] === held[1];
      if (keepsText(otherEnd(i))) {
        // Beside text that stays, the date waits as typed: its pair would be an end the user no longer
        // sees. Not swapped, not the value, and the other end stays, so that input keeps its text.
        if (!unchanged) {
          waiting.current = i;
          endsRef.current = next;
          setDraft(next);
        }
        return;
      }
      // That text read, the date that waited is paired with what it says, even the end it held.
      const waited = waiting.current !== null;
      waiting.current = null;
      // Only a commit earlier in this task can have put these ends there already: nothing to do again
      // (a second `onValueChange` for one range, to a parent that refuses it).
      if (unchanged && !waited) return;
      if (next[0] === null && next[1] === null) {
        endsRef.current = NO_ENDS;
        setDraft(null);
        // The end that was said to be missing is no longer: the range is empty, not incomplete.
        const was = flagged.current;
        flagged.current = null;
        if (was !== null && entries[was].fault === 'incomplete') entries[was].clearFault();
        if (valueRef.current !== null) setValue(null);
        return;
      }
      if (next[0] === null || next[1] === null) {
        endsRef.current = next;
        setDraft(next);
        return;
      }
      // Typed the wrong way round, the two dates change places.
      const range = ordered(next[0], next[1]);
      endsRef.current = range;
      flagged.current = null;
      if (sameRange(range, valueRef.current)) {
        setDraft(null);
        return;
      }
      setDraft(range);
      setValue(range);
      // A parent that refuses the range never renders it: a task later, the inputs go back to its own.
      setTimeout(() => {
        if (!sameRange(valueRef.current, range)) setDraft((was) => (was === range ? null : was));
      }, 0);
    };

    const textOf = (date: string | null) => (date === null ? '' : formatDate(date, locale));
    const readEnd =
      (i: End) =>
      (text: string): EntryReading<string> => {
        const date = parseDate(text, locale);
        if (date === null) return { fault: 'invalid' };
        if (isUnavailable(date, rules)) return { fault: 'unavailable' };
        // With the other end it must make a range the rules take, as the calendar locks the days that
        // would not; not with the end of an input that shows text it could not read instead.
        const other = endsRef.current[otherEnd(i)];
        if (
          other !== null &&
          !keepsText(otherEnd(i)) &&
          !rangeAllowed(ordered(date, other), rules)
        ) {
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
      waiting.current = null;
      request(false);
    };
    const entryOptions = (i: End): UseTypedEntryOptions<string> => ({
      value: ends[i],
      onCommit: (date) => commitEnd(i, date),
      textOf,
      read: readEnd(i),
      // A value that changes brings its text with it, and so does a locale.
      syncKey: `${ends[i] ?? ''}|${locale}`,
      limits: [min, max, isDateUnavailable, allowsUnavailableInRange, minDays, maxDays],
      messages,
      readOnly,
      inputRef: i === 0 ? startRef : endRef,
      writeHidden: NO_WRITE,
      announce,
      // Not the other input: leaving the start for the end is leaving the start, whose text is read
      // (and the two dates change places when they must).
      isInside: (to) =>
        !!(
          inputOf(i)?.contains(to) ||
          buttonRef.current?.contains(to) ||
          contentRef.current?.contains(to) ||
          (!to && pressingButton.current)
        ),
      onLeave: (to) => {
        if (leaves(to)) leaveControl(to, i);
      },
      defaultValue: defaultRange?.[i] ?? null,
      controlled: valueProp !== undefined,
      onReset: reset,
      form,
      emptyFault: () =>
        flagged.current === i && endsRef.current[otherEnd(i)] !== null ? 'incomplete' : null,
      // A date waits beside this input's text: what it says, even its held end, makes the pair.
      rereads: () => waiting.current === otherEnd(i),
    });
    const startEntry = useTypedEntry<string>(entryOptions(0));
    const endEntry = useTypedEntry<string>(entryOptions(1));
    const entries = [startEntry, endEntry] as const;
    /** The input keeps text it could not read or take: the end it holds is not what it shows. */
    function keepsText(i: End) {
      const why = entries[i].currentFault();
      return why === 'invalid' || why === 'unavailable';
    }

    /** Says the range is incomplete on the empty end `i`, as a date that cannot be read is said. */
    const flag = (i: End) => {
      flagged.current = i;
      entries[i].judge();
    };
    /**
     * Focus that left the whole control (the inputs, the button, the popup): the text that waits is
     * read, a range with one date says so on its empty end, and an open popup closes. An input left
     * has just been read: read again, its typed text would be measured against the range it made
     * (the dates swapped), not the one it was typed beside.
     */
    const leaveControl = (to: Node | null, left?: End) => {
      if (left !== 0) startEntry.judge();
      if (left !== 1) endEntry.judge();
      const [first, last] = endsRef.current;
      if ((first === null) !== (last === null)) flag(first === null ? 0 : 1);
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
      waiting.current = null;
    }, [valueKey]);

    // --- Opening: the button, or Alt+ArrowDown in either input. The text that waits in both is read
    // first. Opened from the end input with a start, that start waits for the end the next press sets.
    const openFrom = useRef<End | null>(null);
    const beforeOpen = () => {
      const from = openFrom.current;
      openFrom.current = null;
      startEntry.readPending();
      endEntry.readPending();
      const [first, last] = endsRef.current;
      const fromEnd = from === 1 && first !== null;
      setPending(fromEnd ? { date: first, restart: true } : null);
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
      waiting.current = null;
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
      entries[i].inputProps.onKeyDown(event);
      // Enter with Ctrl, Alt or Meta held is Enter too: Firefox submits the form on any of them.
      if (event.key !== 'Enter' || readOnly || event.defaultPrevented) return;
      // Beside text that stays, or with a date still waiting (the text beside it may have gone since,
      // with a new locale or a later edit), that text is read now, against this date: a waiting draft
      // is never submitted. Text that still stays is not submitted either, and Enter being the user's
      // own act, its message is said again.
      const other = otherEnd(i);
      if (keepsText(other) || waiting.current !== null) {
        entries[other].judge();
        const why = entries[other].currentFault();
        if (why === 'invalid' || why === 'unavailable') {
          event.preventDefault();
          announce(messages[why]);
          return;
        }
      }
      const [first, last] = endsRef.current;
      if ((first === null) !== (last === null)) {
        // A range with one date is not submitted; Enter is the user's own act, so it is said at once.
        event.preventDefault();
        flag(first === null ? 0 : 1);
        return;
      }
      // The form submits right after this keydown, perhaps before React has rendered the range into
      // the hidden inputs, so it goes there now, in order; a task later, when the submit has read
      // them, they are put back in step with the value, which a parent may have refused.
      writeHidden([first, last]);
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
      entries[i].inputProps.onBlur(event);
    };
    // Leaving from the button or the popup is leaving the DateRangePicker too.
    const partBlur = (event: FocusEvent<HTMLElement>) => {
      const to = event.relatedTarget as Node | null;
      // Another window that takes the focus is no leaving.
      if (!to && !document.hasFocus()) return;
      if (leaves(to)) leaveControl(to);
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
        {/* The keys and presses are the calendar's and the presets'; the popup only sees the focus leave. */}
        <div
          {...dialog.popup}
          aria-label={labels?.dialog ?? 'Choose dates'}
          className="flg-surface flg-date-picker-popup flg-date-range-popup"
          data-layout={layout}
          onBlur={partBlur}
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
