import { clsx } from 'clsx';
import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { dataAttr } from '../../internal/data-attr';
import { CheckIcon } from '../../internal/icons';
import { formatTime, timeParts, timeToSeconds } from '../../internal/time';
import type { HourCycle } from '../../internal/time';

export interface TimeListProps extends HTMLAttributes<HTMLDivElement> {
  /** The id of the list; the ids of the rows are made from it. */
  id: string;
  /** The times to list, 'HH:mm'. */
  slots: readonly string[];
  /** The chosen time, which gets the check mark when a row has its second. */
  value: string | null;
  /** The row the keyboard is on, by its time. */
  active: string | null;
  locale: string;
  hourCycle: HourCycle;
  isUnavailable: (slot: string) => boolean;
  onChoose: (slot: string) => void;
  /**
   * `'popup'` (the default) is a popover of its own on the surface of a menu, the TimePicker's.
   * `'column'` is a column inside another popup, the DateTimePicker's, with no surface of its own.
   */
  variant?: 'popup' | 'column';
}

const CHECK = <CheckIcon />;

/** The id of the row of a time, which `aria-activedescendant` points at. */
export function timeOptionId(listId: string, slot: string): string {
  return `${listId}-${slot.replace(':', '')}`;
}

const rowOf = (list: HTMLElement, slot: string) =>
  list.querySelector<HTMLElement>(`[data-time="${slot}"]`);

/** Scrolls the list so that the row of a time is in its middle (the browser stops at both ends). */
export function centerRow(list: HTMLElement, slot: string): void {
  const row = rowOf(list, slot);
  if (!row) return;
  list.scrollTop = row.offsetTop + row.offsetHeight / 2 - list.clientHeight / 2;
}

/** Scrolls the list just far enough to show the row of a time. */
export function revealRow(list: HTMLElement, slot: string): void {
  rowOf(list, slot)?.scrollIntoView({ block: 'nearest' });
}

/**
 * A listbox of times, one row each. The rows take no focus: what has it points at a row with
 * `aria-activedescendant`, the input that owns the list (TimePicker) or the list itself (the column
 * of a DateTimePicker).
 */
export const TimeList = forwardRef<HTMLDivElement, TimeListProps>(function TimeList(
  {
    id,
    slots,
    value,
    active,
    locale,
    hourCycle,
    isUnavailable,
    onChoose,
    variant = 'popup',
    className,
    ...rest
  },
  ref,
) {
  const checked = value === null ? null : timeToSeconds(value);
  return (
    <div
      tabIndex={-1}
      {...rest}
      ref={ref}
      id={id}
      role="listbox"
      className={clsx(
        variant === 'popup'
          ? 'flg-surface flg-menu flg-select-listbox flg-time-list'
          : 'flg-time-list',
        className,
      )}
    >
      {slots.map((slot) => {
        const { clock, period, periodFirst } = timeParts(slot, locale, hourCycle);
        const locked = isUnavailable(slot);
        const selected = checked !== null && timeToSeconds(slot) === checked;
        const periodSpan =
          period === null ? null : <span className="flg-time-option-period">{period}</span>;
        return (
          // The rows take no focus; the input (or the list itself, as a column) points at one, and its
          // keys move through them.
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
          <div
            key={slot}
            id={timeOptionId(id, slot)}
            role="option"
            data-time={slot}
            aria-selected={selected}
            aria-disabled={locked || undefined}
            aria-label={formatTime(slot, locale, { hourCycle, precision: 'minute' })}
            data-highlighted={dataAttr(slot === active)}
            className="flg-menu-item flg-select-option flg-time-option"
            onClick={() => {
              if (!locked) onChoose(slot);
            }}
          >
            <span className="flg-menu-item-icon" aria-hidden="true">
              {selected ? CHECK : null}
            </span>
            {periodFirst ? periodSpan : null}
            <span className="flg-time-option-clock">{clock}</span>
            {periodFirst ? null : periodSpan}
          </div>
        );
      })}
    </div>
  );
});
