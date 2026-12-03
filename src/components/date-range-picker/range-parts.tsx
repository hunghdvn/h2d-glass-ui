/**
 * The parts of a range of dates that a DateRangePicker draws, and the DataGrid's range filter after it:
 * the frame of two inputs, the column of presets and the row of preset chips. No 'use client': they
 * hold no state of the picker, only their own, and are imported by client modules.
 */

import { useState } from 'react';
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  KeyboardEvent,
  ReactElement,
  Ref,
  RefObject,
} from 'react';
import { dataAttr } from '../../internal/data-attr';
import { focusInput } from '../../internal/focus-input';
import { ArrowIcon, CheckIcon } from '../../internal/icons';
import { hasModifier } from '../../internal/roving';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import type { CalendarRange } from '../calendar/Calendar';

type InputProps = InputHTMLAttributes<HTMLInputElement> & { ref: Ref<HTMLInputElement> };

export interface RangeFrameProps {
  size: 'sm' | 'md' | 'lg';
  invalid: boolean;
  disabled: boolean;
  frameRef: Ref<HTMLDivElement>;
  /** The props of the start input; the frame sets its `type`, `autoComplete`, class and `disabled`. */
  start: InputProps;
  /** The props of the end input, as `start`. */
  end: InputProps;
  /** The input whose end the next press on the calendar sets, which gets the accent bar. */
  nextEnd: 'start' | 'end' | null;
  /** The calendar button, its icon as `children`; the frame sets its `type`, class and `disabled`. */
  button?: ButtonHTMLAttributes<HTMLButtonElement> & { ref: Ref<HTMLButtonElement> };
}

/** A preset as the column and the chips show it. */
export interface PresetItem {
  label: string;
  range: CalendarRange;
  /** Its range is the value, both ends. */
  selected: boolean;
  /** Its range breaks a rule of the picker: shown, never applied. */
  locked: boolean;
}

export interface PresetListProps {
  /** The id of the list; the ids of the options are made from it. */
  id: string;
  label: string;
  items: readonly PresetItem[];
  /** The option the keyboard is on, by its index; `null` while the list has no focus. */
  active: number | null;
  onActive: (index: number | null) => void;
  /** Called with an option that is not locked, pressed or chosen with Enter or Space. */
  onChoose: (index: number) => void;
}

export interface PresetChipsProps {
  label: string;
  items: readonly PresetItem[];
  /** Called with a chip that is not locked, pressed. */
  onChoose: (index: number) => void;
  /** The row, which scrolls. */
  rowRef: RefObject<HTMLDivElement | null>;
}

const ARROW = <ArrowIcon direction="right" />;
const CHECK = <CheckIcon />;

/**
 * The frame of an Input around two date inputs, an arrow between them and a calendar button: R1's
 * frame. A press on the frame or on the arrow goes to the start input.
 */
export function RangeFrame({
  size,
  invalid,
  disabled,
  frameRef,
  start,
  end,
  nextEnd,
  button,
}: RangeFrameProps): ReactElement {
  const input = (props: InputProps, which: 'start' | 'end') => (
    <input
      {...props}
      type="text"
      autoComplete="off"
      className="flg-date-range-input"
      data-end={which}
      data-next={dataAttr(nextEnd === which)}
      disabled={disabled}
    />
  );
  return (
    // The frame only forwards presses to the start input; keyboard users reach each input directly.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={frameRef}
      className="flg-input"
      data-size={size}
      data-invalid={dataAttr(invalid)}
      data-disabled={dataAttr(disabled)}
      onMouseDown={focusInput}
    >
      {input(start, 'start')}
      <span className="flg-input-adornment flg-date-range-arrow" aria-hidden="true">
        {ARROW}
      </span>
      {input(end, 'end')}
      {button ? (
        <button {...button} type="button" className="flg-date-picker-button" disabled={disabled} />
      ) : null}
    </div>
  );
}

/** The id of a preset's option, which `aria-activedescendant` points at. */
const optionId = (listId: string, index: number) => `${listId}-${index}`;

/**
 * The presets as a column (R1, from 768px): a listbox that is one Tab stop and points at the option
 * the keyboard is on. The arrows, Home and End move through every option, locked ones too, as the
 * keys of a calendar cross its unavailable days; Enter and Space apply one that is not locked.
 */
export function PresetList({
  id,
  label,
  items,
  active,
  onActive,
  onChoose,
}: PresetListProps): ReactElement {
  const choose = (index: number) => {
    if (items[index]?.locked === false) onChoose(index);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { key } = event;
    // Enter with Ctrl, Alt or Meta held is Enter, as in the inputs.
    if (key === 'Enter' || (key === ' ' && !hasModifier(event))) {
      event.preventDefault();
      if (active !== null) choose(active);
      return;
    }
    if (hasModifier(event)) return;
    const last = items.length - 1;
    let next: number;
    if (key === 'ArrowDown') next = Math.min((active ?? -1) + 1, last);
    else if (key === 'ArrowUp') next = Math.max((active ?? 1) - 1, 0);
    else if (key === 'Home') next = 0;
    else if (key === 'End') next = last;
    // Esc and Tab are the browser's: it closes the popup, and moves the focus on.
    else return;
    event.preventDefault();
    onActive(next);
  };
  const chosen = items.findIndex((item) => item.selected);
  return (
    <div
      id={id}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={active === null ? undefined : optionId(id, active)}
      className="flg-date-range-presets"
      // The keyboard row is there only while the list has the focus: on the chosen preset, else the first.
      onFocus={() => onActive(chosen >= 0 ? chosen : 0)}
      onBlur={() => onActive(null)}
      onKeyDown={handleKeyDown}
    >
      {items.map((item, index) => (
        // The options take no focus; the list points at one, and its keys move through them.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
        <div
          key={index}
          id={optionId(id, index)}
          role="option"
          aria-selected={item.selected}
          aria-disabled={item.locked || undefined}
          data-highlighted={dataAttr(index === active)}
          className="flg-menu-item flg-date-range-preset"
          onClick={() => choose(index)}
        >
          <span className="flg-menu-item-icon" aria-hidden="true">
            {item.selected ? CHECK : null}
          </span>
          {item.label}
        </div>
      ))}
    </div>
  );
}

/** Whether the row is scrolled to its start and to its end, give or take a pixel. */
function edgesOf(row: HTMLElement) {
  return {
    start: row.scrollLeft <= 1,
    end: row.scrollWidth - row.clientWidth - row.scrollLeft <= 1,
  };
}

/**
 * The presets as a row of chips (narrower than 768px): a button each, pressed when its range is the
 * value. The row scrolls sideways; when it shows, the chosen chip is in its middle (else the row is at
 * its start), and an edge with nothing past it is marked so it does not fade.
 */
export function PresetChips({ label, items, onChoose, rowRef }: PresetChipsProps): ReactElement {
  const [edges, setEdges] = useState({ start: true, end: true });
  const follow = () => {
    const row = rowRef.current;
    if (!row) return;
    const next = edgesOf(row);
    setEdges((was) => (was.start === next.start && was.end === next.end ? was : next));
  };
  // When it shows, not after: a chip chosen while the row is open stays where the user scrolled.
  useIsoLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const chip = row.querySelector<HTMLElement>('[aria-pressed="true"]');
    // The row is the chip's offsetParent (it is positioned), so offsetLeft is within it.
    row.scrollLeft = chip ? chip.offsetLeft + chip.offsetWidth / 2 - row.clientWidth / 2 : 0;
    follow();
    // Once, as it shows: the row is the same element for as long as it is shown.
  }, [rowRef]);
  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={label}
      className="flg-date-range-chips"
      data-at-start={dataAttr(edges.start)}
      data-at-end={dataAttr(edges.end)}
      onScroll={follow}
    >
      {items.map((item, index) => (
        <button
          key={index}
          type="button"
          className="flg-date-range-chip"
          aria-pressed={item.selected}
          aria-disabled={item.locked || undefined}
          onClick={() => {
            if (!item.locked) onChoose(index);
          }}
        >
          {item.selected ? CHECK : null}
          {item.label}
        </button>
      ))}
    </div>
  );
}
