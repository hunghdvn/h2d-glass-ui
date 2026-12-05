/**
 * The parts of a range of dates that a DateRangePicker draws, and the DataGrid's range filter after it:
 * the frame of two inputs, the column of presets, the row of preset chips, and the popup's layout,
 * presets and keys (`useRangePopup`, `RangePopupBody`). No 'use client': they hold no state of the
 * picker's value, only their own and the popup's, and are imported by client modules.
 */

import { clsx } from 'clsx';
import { useMemo, useRef, useState } from 'react';
import type {
  ButtonHTMLAttributes,
  FocusEvent,
  InputHTMLAttributes,
  KeyboardEvent,
  ReactElement,
  ReactNode,
  Ref,
  RefObject,
} from 'react';
import { dataAttr } from '../../internal/data-attr';
import { focusInput } from '../../internal/focus-input';
import { ArrowIcon, CheckIcon } from '../../internal/icons';
import { hasModifier } from '../../internal/roving';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { useMediaQuery } from '../../internal/use-media-query';
import { useWriteOnCommit } from '../../internal/use-write-on-commit';
import type { CalendarRange, PendingStart } from '../calendar/Calendar';
import type { DateRangePreset } from './presets';
import { rangeAllowed, resolvePresets, sameRange } from './range-rules';
import type { PresetsOwner, RangeRules, ResolvedPreset } from './range-rules';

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
  /** On the frame, after its own class. */
  className?: string;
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

export interface RangePopupOptions {
  open: boolean;
  /** The popup. */
  contentRef: RefObject<HTMLDivElement | null>;
  /** The dialog's today; the presets wait for it. */
  today: string | null;
  /** Read once per opening, from the render that opened. */
  presets: readonly DateRangePreset[] | undefined;
  /** Who the warnings of a bad preset name: the DateRangePicker's `presets` when left out. */
  presetsOwner?: PresetsOwner;
  weekStartsOn: number;
  /** A preset equal to it is selected. */
  value: CalendarRange | null;
  /** A preset they refuse is locked. */
  rules: RangeRules;
  /** The start that waits for its end in the calendar. */
  pending: PendingStart | null;
  /** Esc anywhere in the popup while a start the user pressed waits. */
  onDropPending: () => void;
  /** Where the focus goes when a layout change removed the part that had it. */
  homeSelector: string;
}

/** The layout of a range popup, its presets, and the props of the popup element. */
export interface RangePopup {
  layout: 'wide' | 'medium' | 'phone';
  months: 1 | 2;
  items: readonly PresetItem[];
  /** The preset the keyboard is on in the column, by its index. */
  active: number | null;
  setActive: (index: number | null) => void;
  /** The props of the popup element; `onBlur` runs after the popup's own. */
  popupProps: (onBlur?: (event: FocusEvent<HTMLDivElement>) => void) => {
    'data-layout': 'wide' | 'medium' | 'phone';
    onFocus: () => void;
    onBlur: (event: FocusEvent<HTMLDivElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  };
}

export interface RangePopupBodyProps {
  popup: RangePopup;
  /** The id of the column of presets. */
  presetsId: string;
  presetsLabel: string;
  /** The row of chips, which scrolls. */
  chipsRef: RefObject<HTMLDivElement | null>;
  onChoosePreset: (index: number) => void;
  /** The calendar. */
  children: ReactNode;
}

const ARROW = <ArrowIcon direction="right" />;
const CHECK = <CheckIcon />;
const NO_PRESETS: readonly ResolvedPreset[] = [];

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
  className,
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
      className={clsx('flg-input', className)}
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

/**
 * The popup of a range of dates: two months from 640px and one below, with the presets as a column
 * beside them from 768px (chips above them below that), worked out from today as it opens. It keeps
 * the focus in the popup when a resize changes the layout, and Esc drops a start the user pressed.
 */
export function useRangePopup({
  open,
  contentRef,
  today,
  presets,
  presetsOwner,
  weekStartsOn,
  value,
  rules,
  pending,
  onDropPending,
  homeSelector,
}: RangePopupOptions): RangePopup {
  // The presets of this opening, and the one the keyboard is on in their column.
  const [resolved, setResolved] = useState<readonly ResolvedPreset[]>(NO_PRESETS);
  const [active, setActive] = useState<number | null>(null);
  // Whether the popup has the focus: set as it comes in, cleared when it goes to an element outside
  // or the popup closes. Focus that goes nowhere leaves it set: the part that had it was removed, or
  // it was a press Safari does not focus, or another window took it (the element keeps it there).
  const focusInPopup = useRef(false);

  // A closed popup keeps nothing of its opening: no row, no presets. An opening that a controlling
  // parent refused leaves none of them either.
  useIsoLayoutEffect(() => {
    if (open) return;
    focusInPopup.current = false;
    if (active !== null) setActive(null);
    if (resolved !== NO_PRESETS) setResolved(NO_PRESETS);
  }, [open, active, resolved]);

  // The presets are worked out once per opening, from today: the list of the render that opened.
  const presetsRef = useRef(presets);
  useWriteOnCommit(() => {
    presetsRef.current = presets;
  });
  useIsoLayoutEffect(() => {
    if (!open || today === null) return;
    const given = presetsRef.current;
    setResolved(
      given && given.length > 0
        ? resolvePresets(given, today, weekStartsOn, presetsOwner)
        : NO_PRESETS,
    );
  }, [open, today, weekStartsOn, presetsOwner]);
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

  // A resize that changes the layout while the popup has the focus replaces the parts that held it
  // (the months, the presets): the focus goes home (`homeSelector`: a DateRangePicker's day with the
  // tab stop, the day it was on when that is still shown), as when the popup opened.
  const seenLayout = useRef(layout);
  useIsoLayoutEffect(() => {
    if (seenLayout.current === layout) return;
    seenLayout.current = layout;
    const popup = contentRef.current;
    if (!open || !focusInPopup.current || !popup) return;
    const focused = popup.ownerDocument.activeElement;
    if (focused !== null && focused !== popup.ownerDocument.body) return;
    popup.querySelector<HTMLElement>(homeSelector)?.focus({ preventScroll: true });
  }, [layout, open, contentRef, homeSelector]);

  const popupProps: RangePopup['popupProps'] = (onBlur) => ({
    'data-layout': layout,
    onFocus: () => {
      focusInPopup.current = true;
    },
    onBlur: (event: FocusEvent<HTMLDivElement>) => {
      const to = event.relatedTarget as Node | null;
      if (to !== null && !contentRef.current?.contains(to)) focusInPopup.current = false;
      onBlur?.(event);
    },
    // Esc while a pressed start waits drops it wherever the focus is in the popup (the presets too,
    // or the calendar, which takes it first), and the popup stays open: the next Esc closes it.
    // Beside a start from the value, which the user did not press, Esc is the popup's.
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Escape' || hasModifier(event) || event.defaultPrevented) return;
      if (pending === null || pending.restart) return;
      event.preventDefault();
      onDropPending();
    },
  });

  return { layout, months, items, active, setActive, popupProps };
}

/**
 * What a range popup shows: the presets (a column with a divider after it, wide; else a row of chips)
 * when there are any, then `children`, the calendar.
 */
export function RangePopupBody({
  popup,
  presetsId,
  presetsLabel,
  chipsRef,
  onChoosePreset,
  children,
}: RangePopupBodyProps): ReactElement {
  const { layout, items } = popup;
  const hasPresets = items.length > 0;
  return (
    <>
      {hasPresets && layout === 'wide' ? (
        <PresetList
          id={presetsId}
          label={presetsLabel}
          items={items}
          active={popup.active}
          onActive={popup.setActive}
          onChoose={onChoosePreset}
        />
      ) : null}
      {hasPresets && layout !== 'wide' ? (
        <PresetChips
          label={presetsLabel}
          items={items}
          onChoose={onChoosePreset}
          rowRef={chipsRef}
        />
      ) : null}
      {hasPresets && layout === 'wide' ? (
        <div className="flg-divider" data-orientation="vertical" aria-hidden="true" />
      ) : null}
      {children}
    </>
  );
}
