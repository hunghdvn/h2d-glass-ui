import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FocusEvent, HTMLAttributes, KeyboardEvent, MouseEvent, ReactElement } from 'react';
import {
  compareIso,
  datePattern,
  formatDate,
  isoMonthOf,
  parseDate,
  parseIso,
  todayIso,
} from '../../../internal/date';
import { getFocusables } from '../../../internal/focus';
import { focusInput } from '../../../internal/focus-input';
import { CalendarIcon } from '../../../internal/icons';
import { Leaving } from '../../../internal/leaving-frame';
import { isComposing } from '../../../internal/roving';
import { useAnnounce } from '../../../internal/use-announce';
import { useIsoLayoutEffect } from '../../../internal/use-iso-layout-effect';
import { usePickerDialog } from '../../../internal/use-picker-dialog';
import type { PickerDialog } from '../../../internal/use-picker-dialog';
import { usePopoverState } from '../../../internal/use-popover-trigger';
import { useTypedEntry } from '../../../internal/use-typed-entry';
import type { EntryReading, UseTypedEntryOptions } from '../../../internal/use-typed-entry';
import { useWriteOnCommit } from '../../../internal/use-write-on-commit';
import { todayIn } from '../../../internal/zone';
import { CalendarView } from '../../calendar/Calendar';
import type { CalendarRange, PendingStart } from '../../calendar/Calendar';
import { RangeFrame, RangePopupBody, useRangePopup } from '../../date-range-picker/range-parts';
import type { PresetsOwner, RangeRules } from '../../date-range-picker/range-rules';
import type { ResolvedColumn } from '../engine/columns';
import {
  conditionOf,
  rangeEnds,
  rangeName,
  shortRangeText,
  withRowCondition,
} from '../engine/filter';
import { useFilterView } from '../filter-context';
import { useGridContext } from '../grid-context';
import { OperatorButton } from './OperatorButton';

/** The two ends of a range of days: a day each, `null` for an open end. */
type Ends = readonly [string | null, string | null];
/** The two inputs of the popup, by index: From, To. */
type End = 0 | 1;

const CALENDAR = <CalendarIcon />;
// No rule holds a range of a filter back: any two days, in order, can be asked for.
const RULES: RangeRules = { allowsUnavailableInRange: true };
// A bad preset warns in the words of the prop the app gave the list in, not as a DateRangePicker it never drew.
const GRID_PRESETS: PresetsOwner = {
  list: '<DataGrid> filterRow.datePresets',
  value: '<DataGrid> filterRow.datePresets has a preset whose value',
};
const NO_LIMITS: readonly unknown[] = [];
// The cell reads its two inputs as one (`settleFilter`) and applies what they say itself, and it submits no
// form: an entry has nothing to commit, write or reset on its own, and its own blur is not used.
const NOTHING = (): void => {};
const INSIDE = (): boolean => true;
// The calendar button is pressed with the mouse only, and leaves the focus where it was.
const KEEP_FOCUS = (event: MouseEvent<HTMLButtonElement>): void => event.preventDefault();
// The popup opens on its From input, and the focus goes back there when a resize takes away its part.
const FROM = 'input[data-end="start"]';

/** An end of a condition as the cell holds it: the day, `null` for an open end. */
const dayOf = (end: unknown): string | null => (typeof end === 'string' ? end : null);

/**
 * The cell of a date or datetime column whose operator is `between` (phase 7 Plan D, G1): a read-only field
 * after the operator's button that says the range short (`shortRangeText`, its year only when an end is in
 * another year than today's) and names it whole (`rangeName`), and a calendar button out of the Tab order. A
 * press, Enter or Alt+ArrowDown opens a popup of its own, as a DateRangePicker's: two inputs, From and To,
 * typed in the grid's locale, two months (one on a phone) and the presets (`filterRow.datePresets`, worked out
 * from today in the zone the column shows its days in).
 *
 * Every way a range is chosen ends in `applyRange`, which writes `[from, to]` (an open end `null`, no end no
 * value) and asks nothing for the range the condition holds. The inputs are read as one, from the text they
 * show (`settleFilter`): when one is left for another part of the popup, and on Enter, which closes the popup
 * once what they say is applied; text that is no day stays with its message, and nothing is applied. The
 * second press of the calendar and a preset apply and close. Each opening starts from the condition, so
 * what was typed and not applied is dropped when Esc or a press outside closes the popup, as it is when the
 * filter is cleared. A condition from outside (a controlling parent) is shown by the field, and by the inputs.
 */
export function DateRangeFilter<TRow>({ column }: { column: ResolvedColumn<TRow> }): ReactElement {
  const { labels, controlLabels, locale, weekStartsOn, datePresets } = useGridContext<TRow>();
  const { filter, apply, onClear, popupHome } = useFilterView();
  const words = controlLabels.dateRange;
  const { id, caption, dataType, dayZone } = column;
  const [start, finish] = rangeEnds(column, conditionOf(filter, id)?.value);
  const from = dayOf(start);
  const to = dayOf(finish);
  const ends: Ends = [from, to];
  const value = useMemo<CalendarRange | null>(
    () => (from !== null && to !== null ? [from, to] : null),
    [from, to],
  );

  // The year of today, which the short text leaves out. It is not known on the server nor as the page
  // hydrates, which both write the year; it is read once mounted, in the zone the column shows.
  const [todayYear, setTodayYear] = useState<number | null>(null);
  useIsoLayoutEffect(() => {
    const today = dataType === 'datetime' ? todayIn(dayZone) : todayIso();
    setTodayYear(parseIso(today)?.year ?? null);
  }, [dataType, dayZone]);
  // Written only when what they say changes: a grid that draws again with the same filter formats nothing.
  const text = useMemo(
    () => shortRangeText(from, to, locale, todayYear, labels.range),
    [from, to, locale, todayYear, labels.range],
  );
  const name = useMemo(
    () => rangeName(caption, from, to, locale, labels),
    [caption, from, to, locale, labels],
  );

  const popover = usePopoverState<HTMLDivElement>({
    open: undefined,
    defaultOpen: false,
    onOpenChange: undefined,
    name: 'DataGrid range filter open',
  });
  const { open, request, contentRef } = popover;
  const frameRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLInputElement | null>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const { announce, region } = useAnnounce();
  // The start pressed in the calendar, waiting for the end.
  const [pending, setPending] = useState<PendingStart | null>(null);

  // --- The two inputs, each showing an end of the condition; a new locale writes what they show in it, and
  // keeps what was said of it.
  const textOf = (day: string | null) => (day === null ? '' : formatDate(day, locale));
  const read = (shown: string): EntryReading<string> => {
    const day = parseDate(shown, locale);
    return day === null ? { fault: 'invalid' } : { value: day };
  };
  const entryOptions = (i: End): UseTypedEntryOptions<string> => ({
    value: ends[i],
    onCommit: NOTHING,
    textOf,
    read,
    syncKey: `${ends[i] ?? ''}`,
    retext: {
      key: locale,
      text: (shown, was) => {
        const day = shown.trim() === '' ? null : parseDate(shown, was);
        return day === null ? shown : formatDate(day, locale);
      },
    },
    limits: NO_LIMITS,
    messages: { invalid: words.invalidDate, unavailable: words.unavailableDate },
    readOnly: false,
    inputRef: i === 0 ? startRef : endRef,
    writeHidden: NOTHING,
    announce,
    isInside: INSIDE,
    defaultValue: ends[i],
    controlled: true,
    onReset: NOTHING,
  });
  const startEntry = useTypedEntry<string>(entryOptions(0));
  const endEntry = useTypedEntry<string>(entryOptions(1));
  const entries = [startEntry, endEntry] as const;

  /** How the popup starts: both inputs show the ends of the condition, with no message, and no start waits. */
  const startFromCondition = () => {
    setPending(null);
    startEntry.commit(from);
    endEntry.commit(to);
  };
  // A clear from outside says there is no condition: what was typed and not applied goes, and the inputs
  // show what the grid keeps (nothing, unless a controlling parent refuses the clear).
  const clearTyped = useRef(startFromCondition);
  useWriteOnCommit(() => {
    clearTyped.current = startFromCondition;
  });
  useEffect(() => onClear(() => clearTyped.current()), [onClear]);

  /**
   * The one way a range goes to the condition, typed, pressed or a preset: two days in order, an open end
   * `null`, no end no value (the operator stays). The ends the condition holds already ask for nothing.
   * Returns the ends in order.
   */
  const applyRange = ([a, b]: Ends): Ends => {
    const next: Ends = a !== null && b !== null && compareIso(a, b) > 0 ? [b, a] : [a, b];
    if (next[0] !== from || next[1] !== to) {
      const empty = next[0] === null && next[1] === null;
      apply(withRowCondition(filter, id, 'between', empty ? undefined : [...next]));
    }
    return next;
  };
  /** What input `j` says as it stands: a day, none (empty), or `null` for text that is no day. */
  const readInput = (j: End): { day: string | null } | null => {
    const shown = entries[j].text;
    if (shown.trim() === '') return { day: null };
    const day = parseDate(shown, locale);
    return day === null ? null : { day };
  };
  /**
   * Both inputs read from the text they show, as one: when they say two days, one or none, that is applied
   * (`applyRange`) and each input then shows its end, in order and in the locale's form; text that is no day
   * keeps its text and says why, and nothing is applied, while an input beside it that now reads says nothing
   * any more. The input the user acted on says it last, so its words are the ones heard. Answers whether it
   * applied.
   */
  const settleFilter = (acted: End, enter: boolean): boolean => {
    const readings = [readInput(0), readInput(1)] as const;
    const [first, last] = readings;
    if (first === null || last === null) {
      for (const j of acted === 0 ? ([1, 0] as const) : ([0, 1] as const)) {
        if (readings[j] === null) entries[j].refuse('invalid', enter);
        else entries[j].clearFault();
      }
      return false;
    }
    const [a, b] = applyRange([first.day, last.day]);
    startEntry.commit(a);
    endEntry.commit(b);
    return true;
  };

  // --- The popup: opened on the field and its button, with the focus on From; each opening starts from the
  // condition. Closed, the focus goes back to the field, or to what stands for it in the cell.
  const dialog = usePickerDialog({
    popover,
    frameRef,
    restoreFocusTo: () => (fieldRef.current ? popupHome('range', id, fieldRef.current) : null),
    canOpen: true,
    beforeOpen: startFromCondition,
    today: {
      given: undefined,
      read: dataType === 'datetime' ? () => todayIn(dayZone) : todayIso,
      key: dayZone,
    },
    focusSelector: FROM,
  });
  // The field opens and closes the popup as the button does, and says so: the handlers read nothing of the
  // element they are on.
  const opener: Pick<HTMLAttributes<HTMLElement>, keyof PickerDialog['button']> = dialog.button;
  // A closed popup keeps no pressed start.
  useIsoLayoutEffect(() => {
    if (!open && pending !== null) setPending(null);
  }, [open, pending]);
  // The layout and the presets of this opening, the focus kept through a resize, and Esc that drops a
  // pressed start.
  const popup = useRangePopup({
    open,
    contentRef,
    today: dialog.today,
    presets: datePresets,
    presetsOwner: GRID_PRESETS,
    weekStartsOn,
    value,
    rules: RULES,
    pending,
    onDropPending: () => setPending(null),
    homeSelector: FROM,
  });

  // The operator leaving `between` from outside takes this cell away, its popup too, and the focus there would
  // fall to the body: it goes to what stands for the field in the cell (`popupHome`, the new operator button)
  // once the new control is drawn, after the commit.
  const homeAfterUnmount = useRef<HTMLElement | null>(null);
  useIsoLayoutEffect(() => {
    const field = fieldRef.current;
    const element = contentRef.current;
    return () => {
      homeAfterUnmount.current = element?.contains(document.activeElement) ? field : null;
    };
  }, [contentRef]);
  useEffect(
    () => () => {
      const field = homeAfterUnmount.current;
      if (field) popupHome('range', id, field)?.focus({ preventScroll: true });
    },
    [popupHome, id],
  );

  // A start pressed in the calendar shows in From, and To empties, until the second press; an input the
  // focus comes to shows what it holds again.
  const shownStart = pending !== null && !pending.restart ? pending.date : null;
  const shownStartText = useMemo(
    () => (shownStart === null ? null : formatDate(shownStart, locale)),
    [shownStart, locale],
  );
  const dropShownStart = () => {
    if (shownStart !== null) setPending(null);
  };

  /** The second press of the calendar, or a preset: applied, and the popup closes. */
  const chooseRange = (range: CalendarRange) => {
    setPending(null);
    applyRange(range);
    request(false);
  };
  const applyPreset = (index: number) => {
    const item = popup.items[index];
    if (item) chooseRange(item.range);
  };

  // --- The keys. Enter (with Ctrl, Alt or Meta too) and Alt+ArrowDown on the field open the popup.
  const handleFieldKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Keys that pick or move through a composition belong to the input method.
    if (isComposing(event) || dialog.openKey(event) || event.key !== 'Enter') return;
    event.preventDefault();
    if (!open) dialog.openPopup();
  };
  // Enter in an input applies both and closes, the focus back on the field; text that is no day keeps the
  // popup open. It never submits a form the grid is in.
  const handleKeyDown = (i: End) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event) || event.key !== 'Enter') return;
    event.preventDefault();
    if (settleFilter(i, true)) request(false);
  };
  // Set by a press in the popup for the blur it brings, which is the mousedown's default action, in the same
  // task: a press on what takes no focus (a title, a gap) sends the focus nowhere, and so does Safari's press
  // on a button.
  const pressingPopup = useRef(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pressTimer.current), []);
  const markPopupPress = () => {
    pressingPopup.current = true;
    clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => {
      pressingPopup.current = false;
    }, 0);
  };
  // An input left for another part of the popup is read with the other, and so is one whose focus a press in
  // the popup sends nowhere. One left for outside the popup applies nothing: for a control there, or for
  // nowhere, as a press outside on what takes no focus does (in Chrome and Firefox its mousedown blurs the
  // input before the light dismiss hides the popup, on pointerup); nor does one in a popup the browser has
  // hidden (Esc, a light dismiss), whose text is dropped as it closes.
  const blur = (event: FocusEvent<HTMLDivElement>) => {
    const left = event.target === startRef.current ? 0 : event.target === endRef.current ? 1 : null;
    const element = contentRef.current;
    if (left === null || !element?.matches(':popover-open')) return;
    const next = event.relatedTarget as Node | null;
    if (next === null ? !pressingPopup.current : !element.contains(next)) return;
    settleFilter(left, false);
  };
  const ownPopupProps = popup.popupProps(blur);
  const popupProps = {
    ...ownPopupProps,
    onMouseDown: markPopupPress,
    // Tab past the last part of the popup, or Shift+Tab before the first, closes it, as the grid's popover
    // does, and the focus goes back to the field.
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      ownPopupProps.onKeyDown(event);
      const element = contentRef.current;
      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey || !element) return;
      const stops = getFocusables(element);
      if ((event.shiftKey ? stops[0] : stops.at(-1)) !== event.target) return;
      event.preventDefault();
      request(false);
    },
  };

  // --- What the popup shows: the message of From, else of To, which both inputs point at; the month of From
  // on the left, and the tab stop on From, else To.
  const message = startEntry.message ?? endEntry.message;
  const errorId = useId();
  const presetsId = useId();
  const pattern = useMemo(() => datePattern(locale), [locale]);
  const input = (i: End) => ({
    ref: i === 0 ? startRef : endRef,
    value:
      i === 0
        ? (shownStartText ?? startEntry.inputProps.value)
        : shownStart === null
          ? endEntry.inputProps.value
          : '',
    'aria-label': i === 0 ? labels.from : labels.to,
    placeholder: pattern,
    'aria-invalid': entries[i].message !== null || undefined,
    'aria-describedby': message === null ? undefined : errorId,
    onChange: entries[i].inputProps.onChange,
    onKeyDown: handleKeyDown(i),
    onFocus: dropShownStart,
  });

  return (
    <div className="flg-date-picker flg-data-grid-range-filter" data-size="sm">
      {/* The frame only forwards presses to the field; keyboard users reach the field directly. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div ref={frameRef} className="flg-input" data-size="sm" onMouseDown={focusInput}>
        <span className="flg-input-adornment">
          <OperatorButton column={column} />
        </span>
        <input
          ref={fieldRef}
          readOnly
          role="combobox"
          className="flg-data-grid-range-text"
          aria-label={name}
          placeholder={labels.between}
          value={text}
          aria-haspopup={opener['aria-haspopup']}
          aria-expanded={opener['aria-expanded']}
          aria-controls={opener['aria-controls']}
          onPointerDown={opener.onPointerDown}
          onPointerCancel={opener.onPointerCancel}
          onClick={opener.onClick}
          onKeyDown={handleFieldKeyDown}
        />
        <button
          type="button"
          className="flg-date-picker-button"
          tabIndex={-1}
          aria-hidden="true"
          aria-label={words.openCalendar}
          onMouseDown={KEEP_FOCUS}
          onPointerDown={opener.onPointerDown}
          onPointerCancel={opener.onPointerCancel}
          onClick={opener.onClick}
        >
          {CALENDAR}
        </button>
      </div>
      <Leaving of={contentRef} open={open}>
        <div
          {...dialog.popup}
          aria-label={labels.filterCell(caption)}
          className="flg-surface flg-date-picker-popup flg-date-range-popup flg-data-grid-range-popup"
          {...popupProps}
        >
          {open ? (
            <RangePopupBody
              popup={popup}
              presetsId={presetsId}
              presetsLabel={words.presets}
              chipsRef={chipsRef}
              onChoosePreset={applyPreset}
            >
              <div className="flg-data-grid-range-main">
                <RangeFrame
                  className="flg-data-grid-range-ends"
                  size="sm"
                  invalid={message !== null}
                  disabled={false}
                  frameRef={null}
                  nextEnd={null}
                  start={input(0)}
                  end={input(1)}
                />
                {message === null ? null : (
                  <p id={errorId} className="flg-field-error">
                    {message}
                  </p>
                )}
                <CalendarView
                  mode="range"
                  value={value}
                  pending={pending}
                  onPendingChange={setPending}
                  onComplete={chooseRange}
                  defaultMonth={from === null ? undefined : isoMonthOf(from)}
                  defaultFocus={from ?? to ?? undefined}
                  numberOfMonths={popup.months}
                  weekStartsOn={weekStartsOn}
                  locale={locale}
                  today={dialog.today ?? undefined}
                  labels={words}
                />
              </div>
            </RangePopupBody>
          ) : null}
        </div>
      </Leaving>
      {region}
    </div>
  );
}
