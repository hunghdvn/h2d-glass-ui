import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { isIsoDate } from '../../../internal/date';
import { isNumber } from '../../../internal/number';
import { isComposing } from '../../../internal/roving';
import { isIsoTime } from '../../../internal/time';
import { useIsoLayoutEffect } from '../../../internal/use-iso-layout-effect';
import { useWriteOnCommit } from '../../../internal/use-write-on-commit';
import { DatePicker } from '../../date-picker/DatePicker';
import { Input } from '../../input/Input';
import { Select, SelectItem } from '../../select/Select';
import { TimePicker } from '../../time-picker/TimePicker';
import { isDataColumn } from '../engine/columns';
import type { ResolvedColumn } from '../engine/columns';
import { hasSeconds } from '../engine/editor-values';
import type { PinPlace } from '../engine/layout';
import type { DataGridFilter } from '../types';
import {
  conditionOf,
  formatFilterNumber,
  parseFilterNumber,
  shownOperator,
  withRowCondition,
} from '../engine/filter';
import { useFilterView } from '../filter-context';
import { useGridContext } from '../grid-context';
import { useComposition } from '../hooks/use-composition';
import { BetweenFilter } from './BetweenFilter';
import { DateRangeFilter } from './DateRangeFilter';
import { OperatorButton } from './OperatorButton';
import { pinAttributes } from './pin-attributes';

/** How long after the last key of a filter cell what was typed is applied, in milliseconds. */
export const FILTER_DELAY = 400;

/**
 * What a typed cell holds as the cell reads it: the text of a string column, `''` for none; the number of a
 * number column, `undefined` for none. What the cell compares with what it last sent or took.
 */
type Held = string | number | undefined;

const heldOf = (value: unknown, numeric: boolean): Held => {
  if (numeric) return isNumber(value) ? value : undefined;
  return typeof value === 'string' ? value : '';
};
const showHeld = (held: Held, locale: string): string =>
  typeof held === 'number' ? formatFilterNumber(held, locale) : (held ?? '');
const readText = (text: string, numeric: boolean, locale: string): Held =>
  numeric ? (parseFilterNumber(text, locale) ?? undefined) : text;

/**
 * The input of a string column and of a number column (spec phase 6 §3.6, §4.3 F1, §6.3): the
 * operator's button is its start content. It keeps the text it shows, so a keystroke draws this
 * cell and nothing else; the text goes to the column's condition `FILTER_DELAY` after the last key,
 * or at once for Enter and when the input is left (pressing the operator button is leaving it);
 * while an input method composes nothing is armed, and the delay starts when the composition ends.
 * Esc with text in the input clears it, and that is applied at once; the key is cancelled, so the
 * grid does not take it, and the next Esc, with no text, is the grid's. A condition that the filter
 * takes from outside (a controlled parent, `clearFilter()`) replaces the text and drops a pending
 * one; one the cell sent itself, which a parent may give back later than a newer keystroke, does
 * not. The operator the user chose stays. When `locale` changes, the text that is the held number written in
 * the old locale is written in the new one; any other text stays.
 *
 * A number is read by `parseFilterNumber` in the grid's locale and held as a number (the state holds numbers
 * only). Text that is no number is marked `invalid` and stays as typed; it is applied as no value, so the
 * condition it replaces goes (once: a condition that was not there is not touched).
 */
function TypedFilter<TRow>({
  column,
  numeric,
}: {
  column: ResolvedColumn<TRow>;
  numeric: boolean;
}) {
  const { labels, locale } = useGridContext<TRow>();
  const { filter, apply, onClear } = useFilterView();
  const held = heldOf(conditionOf(filter, column.id)?.value, numeric);
  const [text, setText] = useState(() => showHeld(held, locale));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The text that waits for the timer, `null` when none does.
  const pending = useRef<string | null>(null);
  // The value this cell last sent or took from the filter: what tells a change from outside from the echo
  // of one of its own.
  const known = useRef(held);
  const latest = useRef({ filter, locale, text });
  useWriteOnCommit(() => {
    latest.current = { filter, locale, text };
  });
  // The locale the text was last written in, to tell a change of it from any other run of the effect.
  const written = useRef(locale);

  const drop = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    pending.current = null;
  }, []);
  const id = column.id;
  const send = useCallback(
    (next: string) => {
      drop();
      const { filter: now, locale: where } = latest.current;
      const sent = readText(next, numeric, where);
      known.current = sent;
      apply(withRowCondition(now, id, conditionOf(now, id)?.operator, sent));
    },
    [apply, drop, id, numeric],
  );
  const flush = () => {
    if (pending.current !== null) send(pending.current);
  };

  useEffect(() => {
    const before = written.current;
    written.current = locale;
    if (Object.is(held, known.current)) {
      // A new locale writes the number it holds again, unless the text is something else: waiting to be
      // sent, or text the user typed that is no longer (or never was) that number.
      if (
        before !== locale &&
        pending.current === null &&
        latest.current.text === showHeld(held, before)
      ) {
        setText(showHeld(held, locale));
      }
      return;
    }
    known.current = held;
    drop();
    setText(showHeld(held, locale));
  }, [held, locale, drop]);
  useEffect(() => drop, [drop]);
  // A clear from outside says there is no condition: the text that waits goes, and so does the text shown.
  useEffect(
    () =>
      onClear(() => {
        drop();
        known.current = heldOf(undefined, numeric);
        setText('');
      }),
    [onClear, drop, numeric],
  );

  // Typed text waits for the timer, and while an input method composes it waits for the end of the
  // composition, which arms it.
  const arm = (next: string) => {
    drop();
    pending.current = next;
    timer.current = setTimeout(() => send(next), FILTER_DELAY);
  };
  const composition = useComposition(arm);
  const change = (next: string) => {
    setText(next);
    if (composition.composing.current) {
      drop();
      pending.current = next;
    } else {
      arm(next);
    }
  };

  return (
    <Input
      size="sm"
      autoComplete="off"
      inputMode={numeric ? 'decimal' : undefined}
      className={numeric ? 'flg-data-grid-filter-number' : undefined}
      invalid={numeric && text.trim() !== '' && readText(text, true, locale) === undefined}
      aria-label={labels.filterCell(column.caption)}
      startContent={<OperatorButton column={column} />}
      value={text}
      {...composition.props}
      onChange={(event: ChangeEvent<HTMLInputElement>) => change(event.target.value)}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        // Enter that confirms a candidate of an input method is the method's. Any other applies, and does
        // not submit a form that the grid is in.
        if (event.key === 'Enter' && !isComposing(event)) {
          event.preventDefault();
          flush();
        }
        // Esc that clears: not while a method composes, and not with no text, which is the grid's Esc.
        if (event.key === 'Escape' && !isComposing(event) && text !== '') {
          event.preventDefault();
          setText('');
          send('');
        }
      }}
      onBlur={flush}
    />
  );
}

/**
 * What the picker of a date or a time cell shares (spec phase 6 §4.3 F1, §6.3; phase 7 Plan D): the picker is
 * controlled by the filter, so a condition that changes from outside is shown, and the cell keeps the day or time
 * the picker holds while its text is a fault.
 *
 * Text that is no day or time is treated as the number cell treats text that is no number: the picker refuses
 * it (`aria-invalid` on its input, which the cell watches), and the cell takes its condition's value away,
 * once, and only if there was one. The text and the picker's fault stay as they are, which a picker that was
 * given `null` would not do (a value that changes brings its text), so the picker keeps being given the value
 * that was dropped (`dropped`) until the cell holds one again; the very value typed back is applied here, since
 * the picker sees no change in it. Esc with text clears it and applies, as in the other cells (the picker is
 * made anew: its text is its own, `key`); with none it is the grid's. A picker whose list is open keeps the
 * first Esc, which closes the list (`aria-expanded`). A clear from outside (`clearFilter()`, the panel's or the
 * empty grid's button) makes it anew too and drops the value it kept. `accepts` says which values of the
 * condition are the picker's (an ISO day, an ISO time).
 */
function usePickedCondition<TRow>(
  column: ResolvedColumn<TRow>,
  accepts: (value: unknown) => value is string,
) {
  const { filter, apply, onClear } = useFilterView();
  const condition = conditionOf(filter, column.id);
  const held = accepts(condition?.value) ? condition.value : null;
  const [dropped, setDropped] = useState<string | null>(null);
  if (held !== null && dropped !== null) setDropped(null);
  const [generation, setGeneration] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const refocus = useRef(false);
  const id = column.id;
  const setValue = (now: DataGridFilter, value: string | undefined) =>
    apply(withRowCondition(now, id, conditionOf(now, id)?.operator, value));
  // What the picker's verdict on its text (`aria-invalid` on its input) asks of the cell, as of the last
  // commit.
  const settle = useRef(() => {});
  useWriteOnCommit(() => {
    settle.current = () => {
      if (input.current?.getAttribute('aria-invalid') === 'true') {
        if (held === null) return;
        setDropped(held);
        setValue(filter, undefined);
      } else if (dropped !== null) {
        setDropped(null);
        setValue(filter, dropped);
      }
    };
  });
  // The verdict comes from inside the picker, when it judges the text (the text is left, Enter is pressed):
  // the input's attribute is where it can be read, and its change is what tells the cell to look.
  useEffect(() => {
    const field = input.current;
    if (!field) return;
    const watch = new MutationObserver(() => settle.current());
    watch.observe(field, { attributes: true, attributeFilter: ['aria-invalid'] });
    return () => watch.disconnect();
  }, [generation]);
  // A clear from outside says there is no condition: the value that was dropped goes, and the picker is made
  // anew, so the text it kept and its fault go too. The focus stays where it is.
  useEffect(
    () =>
      onClear(() => {
        setDropped(null);
        setGeneration((count) => count + 1);
      }),
    [onClear],
  );
  useIsoLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    input.current?.focus({ preventScroll: true });
  });
  return {
    key: generation,
    ref: input,
    value: held ?? dropped,
    onValueChange: (next: string | null) => {
      setDropped(null);
      setValue(filter, next ?? undefined);
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      // Esc that clears: not while a method composes, not while the picker's list is open (the first Esc
      // closes it), and not with no text, which is the grid's Esc.
      if (
        event.key === 'Escape' &&
        !isComposing(event) &&
        event.currentTarget.getAttribute('aria-expanded') !== 'true' &&
        event.currentTarget.value !== ''
      ) {
        event.preventDefault();
        setDropped(null);
        if (held !== null) setValue(filter, undefined);
        refocus.current = true;
        setGeneration((count) => count + 1);
      }
    },
  };
}

/**
 * The DatePicker of a date column and of a datetime column (spec phase 6 §4.3 F1, §6.3): its calendar button
 * is the picker's own, the operator's button its start content. A day typed (when the text is left or Enter
 * is pressed) or picked applies at once, with the operator the user chose; emptying the text takes the value
 * away. A datetime is filtered by its day in the zone its cells are shown in (`filterKey`), so the picker holds a day
 * for both. The rest is `usePickedCondition`'s.
 */
function DateFilter<TRow>({ column }: { column: ResolvedColumn<TRow> }) {
  const { labels, controlLabels, locale, weekStartsOn } = useGridContext<TRow>();
  const { key, ref, ...picked } = usePickedCondition(column, isIsoDate);
  return (
    <DatePicker
      key={key}
      ref={ref}
      {...picked}
      size="sm"
      locale={locale}
      weekStartsOn={weekStartsOn}
      labels={controlLabels.date}
      aria-label={labels.filterCell(column.caption)}
      startContent={<OperatorButton column={column} />}
    />
  );
}

/**
 * The TimePicker of a time column (spec phase 7 Plan D): the clock button is the picker's own, the operator's
 * button its start content. A time typed (when the text is left or Enter is pressed) or chosen in the list
 * applies at once, with the operator the user chose; emptying the text takes the value away. The time is held
 * as the picker writes it, `HH:mm` or `HH:mm:ss`; the grid's locale writes it. It reads and writes seconds when
 * the column holds them (`secondsColumns`) or the condition's time has them, else minutes. The rest is
 * `usePickedCondition`'s.
 */
function TimeFilter<TRow>({ column }: { column: ResolvedColumn<TRow> }) {
  const { labels, controlLabels, locale, secondsColumns } = useGridContext<TRow>();
  const { key, ref, ...picked } = usePickedCondition(column, isIsoTime);
  const seconds = secondsColumns.includes(column.id) || hasSeconds(picked.value);
  return (
    <TimePicker
      key={key}
      ref={ref}
      {...picked}
      size="sm"
      className="flg-data-grid-time"
      locale={locale}
      labels={controlLabels.time}
      precision={seconds ? 'second' : 'minute'}
      aria-label={labels.filterCell(column.caption)}
      startContent={<OperatorButton column={column} />}
    />
  );
}

// The value of the "(All)" item: a choice that takes the condition away. The other items' are their indexes.
const ALL = 'all';

/**
 * The Select of a boolean and of a lookup (spec phase 6 §4.3 F1, §6.3): no operator, its first item is the
 * way back to no condition ("(All)", which the placeholder alone does not give). The values of a Select are
 * strings, so an item's is its index, and the condition holds the item's own value (a lookup's may be a
 * number). A choice applies at once, with `=`. A held value that no item has shows the placeholder.
 */
function ChoiceFilter<TRow>({ column }: { column: ResolvedColumn<TRow> }) {
  const { labels } = useGridContext<TRow>();
  const { filter, apply } = useFilterView();
  const choices = column.choices ?? [
    { value: true, text: column.keyText(true) },
    { value: false, text: column.keyText(false) },
  ];
  const value = conditionOf(filter, column.id)?.value;
  const at = choices.findIndex((choice) => Object.is(choice.value, value));
  return (
    <Select
      size="sm"
      aria-label={labels.filterCell(column.caption)}
      placeholder={labels.all}
      value={at >= 0 ? String(at) : null}
      onValueChange={(chosen) => {
        const choice = chosen === ALL ? undefined : choices[Number(chosen)];
        apply(
          choice
            ? withRowCondition(filter, column.id, '=', choice.value)
            : withRowCondition(filter, column.id, undefined, undefined),
        );
      }}
    >
      <SelectItem value={ALL}>{labels.all}</SelectItem>
      {choices.map((choice, index) => (
        <SelectItem key={index} value={String(index)}>
          {choice.text}
        </SelectItem>
      ))}
    </Select>
  );
}

// What a column draws in its cell: the control of its kind. A range (`between`) is a cell of its own: of days,
// a field with a popup of its own (`DateRangeFilter`); of numbers or times, one that opens the filter popover.
function ControlOf<TRow>({ column }: { column: ResolvedColumn<TRow> }) {
  const { filter } = useFilterView();
  if (column.choices || column.dataType === 'boolean') return <ChoiceFilter column={column} />;
  if (column.dataType === 'string') return <TypedFilter column={column} numeric={false} />;
  if (shownOperator(column, conditionOf(filter, column.id)) === 'between') {
    return column.dataType === 'date' || column.dataType === 'datetime' ? (
      <DateRangeFilter column={column} />
    ) : (
      <BetweenFilter column={column} />
    );
  }
  if (column.dataType === 'number') return <TypedFilter column={column} numeric />;
  return column.dataType === 'time' ? (
    <TimeFilter column={column} />
  ) : (
    <DateFilter column={column} />
  );
}

/**
 * A cell of the filter row. It is a cell of the grid, the Tab stop when it is the active one, and it holds
 * its control, which has the focus only after Enter or F2 (the data grid pattern of the APG). A column that
 * does not filter (`allowFiltering`) and the column of boxes have an empty cell, so the row has as many
 * cells as the titles.
 */
export function FilterCell<TRow>({
  column,
  isActive,
  pin,
}: {
  column: ResolvedColumn<TRow>;
  /** Whether this cell is the active cell, the one Tab stop of the grid. */
  isActive: boolean;
  /** Where the cell sticks, if its column is pinned. */
  pin: PinPlace | undefined;
}) {
  const filters = isDataColumn(column) && column.allowFiltering;
  return (
    <td
      className="flg-table-cell flg-data-grid-filter-cell"
      tabIndex={isActive ? 0 : -1}
      data-align={column.align}
      data-service={column.service}
      {...pinAttributes(pin)}
    >
      {filters ? <ControlOf column={column} /> : null}
    </td>
  );
}
