'use client';

import { clsx } from 'clsx';
import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  ChangeEvent,
  CSSProperties,
  InputHTMLAttributes,
  KeyboardEvent,
  ReactNode,
} from 'react';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import { dataAttr } from '../../internal/data-attr';
import { checkedLimits, checkedTime } from '../../internal/date-props';
import { markAsFieldControl, useControlError, useFieldProps } from '../../internal/field-context';
import { focusInput } from '../../internal/focus-input';
import { hasContent } from '../../internal/has-content';
import { ClockIcon } from '../../internal/icons';
import { joinIds } from '../../internal/join-ids';
import { mergeRefs } from '../../internal/merge-refs';
import { hasModifier, isComposing } from '../../internal/roving';
import {
  compareTime,
  formatTime,
  hourCycleOf,
  isTimeUnavailableIn,
  nearestSlot,
  parseTime,
  timePattern,
  timeSlots,
} from '../../internal/time';
import type { HourCycle, TimePrecision } from '../../internal/time';
import { useAnnounce } from '../../internal/use-announce';
import { useControllableState } from '../../internal/use-controllable-state';
import { useFloating } from '../../internal/use-floating';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { usePopover } from '../../internal/use-popover';
import { usePopoverState, useTriggerPress } from '../../internal/use-popover-trigger';
import { useTypedEntry } from '../../internal/use-typed-entry';
import { devWarn } from '../../internal/warn';
import { TimeList, centerRow, revealRow, timeOptionId } from './time-list';

/** The words the TimePicker says itself; translate them with the page. */
export interface TimePickerLabels {
  /** The name of the clock button. Default `"Choose time"`. */
  openList?: string;
  /** The name of the list of times. Default `"Choose time"`. */
  list?: string;
  /** What is said of text that is no time. Default `"Invalid time"`. */
  invalidTime?: string;
  /** What is said of a time outside `min` and `max`, or one `isTimeUnavailable` marks. Default `"This time is not available"`. */
  unavailableTime?: string;
}

export interface TimePickerProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'step'
> {
  /** The chosen time, `'HH:mm'` or `'HH:mm:ss'`; `null` is no time. Pass it with `onValueChange` to control it. */
  value?: string | null;
  /** The chosen time at first, when `value` is not controlled. */
  defaultValue?: string;
  /**
   * Called with the time the user chooses, typed or picked, or `null` when they empty the text. Not
   * called when the parent changes `value`.
   */
  onValueChange?: (value: string | null) => void;
  /** Whether the list is open. Pass it with `onOpenChange` to control it. */
  open?: boolean;
  /** Whether the list starts open, when `open` is not controlled. */
  defaultOpen?: boolean;
  /** Called with the new state whenever the list opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** The first time that can be chosen, `'HH:mm'` or `'HH:mm:ss'`. The list counts its steps from it. */
  min?: string;
  /** The last time that can be chosen. */
  max?: string;
  /** The minutes between the times of the list, a whole number from 1 to 1440. Default 30. */
  step?: number;
  /** Marks a time that cannot be chosen. It gets the time as the value is written, `'HH:mm'` or `'HH:mm:ss'`. */
  isTimeUnavailable?: (time: string) => boolean;
  /** `'h12'` writes a day period (AM, PM); `'h23'` does not. Default: the one of the locale. */
  hourCycle?: HourCycle;
  /** `'second'` reads and writes seconds as well. The list still has a row for each minute. Default `'minute'`. */
  precision?: TimePrecision;
  /** BCP 47 locale of the text and of the list. Default `"en-US"`. */
  locale?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Shown before the text, as an Input's: for example an icon or a small button. Decorative unless it is interactive. */
  startContent?: ReactNode;
  /** Marks the value as wrong. Inside a Field with an error this is already true. */
  invalid?: boolean;
  /** The words of the button, the list and the messages. */
  labels?: TimePickerLabels;
  /** On the element around the input. */
  className?: string;
  /** On the element around the input. */
  style?: CSSProperties;
}

const CLOCK = <ClockIcon />;
const NO_SLOTS: readonly string[] = [];

/** `value` as it is, or undefined with a warning that names the prop when it is not a time. */
const checked = (name: string, value: string | null | undefined) =>
  checkedTime('TimePicker', name, value);

const stepOf = (step: number): number => {
  if (Number.isInteger(step) && step >= 1 && step <= 1440) return step;
  devWarn('<TimePicker> step is a whole number of minutes from 1 to 1440; 30 is used.');
  return 30;
};

/**
 * A text input that reads a time typed in the way of its locale, with a clock button that opens a
 * list of times under it, and a hidden input that takes `HH:mm` (or `HH:mm:ss`) to a form. Times are
 * strings (`'14:30'`), never `Date`s. `ref` is the text input; `className` and `style` go on the
 * element around it.
 */
export const TimePicker = markAsFieldControl(
  forwardRef<HTMLInputElement, TimePickerProps>(function TimePicker(props, ref) {
    const {
      value: valueProp,
      defaultValue,
      onValueChange,
      open: openProp,
      defaultOpen = false,
      onOpenChange,
      min: minProp,
      max: maxProp,
      step: stepProp = 30,
      isTimeUnavailable,
      hourCycle: hourCycleProp,
      precision: precisionProp = 'minute',
      locale = 'en-US',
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
    const { announce, region } = useAnnounce();

    // A prop that makes no sense is replaced by its default, with a warning that says which.
    const step = stepOf(stepProp);
    let precision: TimePrecision = 'minute';
    if (precisionProp === 'second' || precisionProp === 'minute') precision = precisionProp;
    else devWarn("<TimePicker> precision is 'minute' or 'second'; 'minute' is used.");
    let hourCycleGiven: HourCycle | undefined;
    if (hourCycleProp === undefined || hourCycleProp === 'h12' || hourCycleProp === 'h23') {
      hourCycleGiven = hourCycleProp;
    } else {
      devWarn("<TimePicker> hourCycle is 'h12' or 'h23'; the one of the locale is used.");
    }
    const hourCycle = hourCycleOf(locale, hourCycleGiven);
    const options = { hourCycle, precision };

    // A time that cannot be read is left out, so a typo shows a picker without it, not none.
    const { min, max } = checkedLimits('TimePicker', minProp, maxProp, 'time');
    const defaultTime = checked('defaultValue', defaultValue) ?? null;

    // --- The value, and the text that stands for it.
    const [value, setValue, resetValue] = useControllableState<string | null>({
      // `null` is a controlled picker without a time; `undefined` leaves the value to the picker.
      value: valueProp === undefined ? undefined : (checked('value', valueProp) ?? null),
      defaultValue: defaultTime,
      onChange: onValueChange,
      name: 'TimePicker value',
    });

    const frameRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const mergedRef = useMemo(() => mergeRefs(ref, inputRef), [ref]);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const hiddenRef = useRef<HTMLInputElement>(null);
    const listId = useId();

    // --- Open state.
    const { open, request, report, contentRef, pendingToggle } = usePopoverState<HTMLDivElement>({
      open: openProp,
      defaultOpen,
      onOpenChange,
      name: 'TimePicker open',
    });

    // A list still open when the focus leaves the TimePicker closes, and the focus stays where the
    // user sent it. It closes a task later, when the focus has arrived: while the `focusout` is
    // dispatched the document has no focused element, and a list that closes then would send the
    // focus back to the input.
    const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(leaveTimer.current), []);
    const closeLater = () => {
      clearTimeout(leaveTimer.current);
      leaveTimer.current = setTimeout(() => request(false), 0);
    };

    const unavailable = (time: string) =>
      isTimeUnavailableIn(time, { min, max, isTimeUnavailable });
    const entry = useTypedEntry<string>({
      value,
      onCommit: setValue,
      equals: (a, b) => compareTime(a, b) === 0,
      textOf: (time) => (time === null ? '' : formatTime(time, locale, options)),
      // The text of the value it holds is the entry's to read; this is any other text.
      read: (text) => {
        const time = parseTime(text, locale, { precision });
        if (time === null) return { fault: 'invalid' };
        return unavailable(time) ? { fault: 'unavailable' } : { value: time };
      },
      // A value that changes brings its text with it, and so does anything that writes it.
      syncKey: `${value ?? ''}|${locale}|${hourCycle}|${precision}`,
      limits: [min, max, isTimeUnavailable],
      messages: {
        invalid: labels?.invalidTime ?? 'Invalid time',
        unavailable: labels?.unavailableTime ?? 'This time is not available',
      },
      readOnly,
      inputRef,
      writeHidden: (time) => {
        if (hiddenRef.current) hiddenRef.current.value = time ?? '';
      },
      announce,
      // Focus that stays among the input, the button and the list has not left the control.
      isInside: (to) =>
        !!(
          inputRef.current?.contains(to) ||
          buttonRef.current?.contains(to) ||
          contentRef.current?.contains(to)
        ),
      onLeave: (to) => {
        if (open && to) closeLater();
      },
      defaultValue: defaultTime,
      controlled: valueProp !== undefined,
      onReset: () => {
        resetValue(defaultTime);
        request(false);
      },
      form,
    });
    // The message goes to the Field, which shows it unless it has an `error` of its own, or comes back
    // here to be shown under the frame.
    const ownError = useControlError(entry.message);
    const fieldProps = useFieldProps({
      id,
      invalid: invalidProp ?? (entry.message === null ? undefined : true),
      required,
      disabled: disabledProp,
      'aria-describedby': joinIds(describedBy, ownError?.id),
      'aria-invalid': ariaInvalid,
    });
    const { invalid, disabled = false } = fieldProps;

    // A TimePicker that becomes disabled while open closes, as a native control does.
    useIsoLayoutEffect(() => {
      if (disabled && open) request(false);
    }, [disabled, open, request]);

    // --- The rows, and the one the keyboard is on (by its time, so it survives a change of rows).
    const slots = useMemo(() => timeSlots({ step, min, max }), [step, min, max]);
    const slotsKey = useMemo(() => slots.join(), [slots]);
    const [active, setActive] = useState<string | null>(null);
    useIsoLayoutEffect(() => {
      if (active !== null && !slots.includes(active)) setActive(null);
    }, [slotsKey, active]);
    // A closed list has no row, and neither has an arrow's opening that a controlling parent refused:
    // opening through `open` later places none.
    useIsoLayoutEffect(() => {
      if (!open && active !== null) setActive(null);
    }, [open, active]);
    const current = open && active !== null && slots.includes(active) ? active : null;

    /** The row for the first ↓ or ↑: that of the value (the nearest one), else the first or last. */
    const rowFor = (how: 'down' | 'up', time: string | null): string | null => {
      if (time === null) return (how === 'down' ? slots[0] : slots[slots.length - 1]) ?? null;
      return slots[nearestSlot(slots, time)] ?? null;
    };
    // `how` is how the user asked: the arrow keys place the keyboard row, the button and Alt+ArrowDown
    // leave the list with none. The text that waits is read first, so the list opens on its time (text
    // that cannot be read is not judged: the user has not left it).
    const openList = (how: 'down' | 'up' | 'plain') => {
      if (disabled || readOnly) return;
      const held = entry.readPending();
      setActive(how === 'plain' ? null : rowFor(how, held));
      request(true);
    };
    // A press on the button light-dismisses an open list before the click arrives: it closes it.
    const press = useTriggerPress(open, (wasOpen) => {
      if (wasOpen) request(false);
      else {
        // The focus goes to the input first: its keys drive the list, and it names the row.
        inputRef.current?.focus({ preventScroll: true });
        openList('plain');
      }
    });

    usePopover(contentRef, {
      open,
      onOpenChange: report,
      pendingToggle,
      restoreFocusTo: () => inputRef.current,
    });
    useFloating({
      open,
      reference: () => frameRef.current,
      floating: contentRef,
      side: 'bottom',
      align: 'start',
      offset: 6,
      maxHeight: 312,
      matchWidth: true,
      // Opens scrolled so that the keyboard row, else the checked one, else the nearest to the value
      // is in the middle; with no value the list starts at its top.
      onPlaced: () => {
        const list = contentRef.current;
        if (!list) return;
        const slot =
          current ?? (value === null ? null : (slots[nearestSlot(slots, value)] ?? null));
        if (slot === null) list.scrollTop = 0;
        else centerRow(list, slot);
      },
    });

    const timeOf = (slot: string) => (precision === 'second' ? `${slot}:00` : slot);
    const choose = (slot: string) => {
      // A list opened by `open` or `defaultOpen` can show while read-only; a row pressed in it
      // changes nothing, as typing does not.
      if (readOnly) return;
      const time = timeOf(slot);
      // The time it already has, written another way ('08:30:00'), is kept as it is: `equals` says so.
      entry.commit(time);
      inputRef.current?.focus({ preventScroll: true });
      request(false);
    };
    const moveTo = (slot: string | null) => {
      if (slot === null) return;
      setActive(slot);
      if (contentRef.current) revealRow(contentRef.current, slot);
    };

    // --- The text. The arrows, Home, End and Enter drive the list while it is open.
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      // Keys that pick or move through a composition belong to the input method.
      if (isComposing(event)) return;
      const { key } = event;
      if ((key === 'ArrowDown' || key === 'ArrowUp') && !event.ctrlKey && !event.metaKey) {
        const how = key === 'ArrowDown' ? 'down' : 'up';
        if (event.altKey) {
          if (how === 'down') {
            event.preventDefault();
            if (!open) openList('plain');
          } else if (open) {
            event.preventDefault();
            request(false);
          }
        } else if (!open) {
          event.preventDefault();
          openList(how);
        } else {
          event.preventDefault();
          const at = current === null ? -1 : slots.indexOf(current);
          // Read-only (made so while the list is open), the typed text is left unread, as opening does.
          if (at < 0) moveTo(rowFor(how, readOnly ? value : entry.readPending()));
          else
            moveTo(
              slots[Math.min(Math.max(at + (how === 'down' ? 1 : -1), 0), slots.length - 1)] ??
                null,
            );
        }
      } else if ((key === 'Home' || key === 'End') && open && !hasModifier(event)) {
        event.preventDefault();
        moveTo((key === 'Home' ? slots[0] : slots[slots.length - 1]) ?? null);
      } else if (key === 'Enter' && open) {
        // The form is not submitted while the list is open, as with a Combobox: Enter picks or reads,
        // and closes. Enter once it is closed submits. Ctrl, Alt or Meta held change nothing, since
        // Firefox submits on those too.
        event.preventDefault();
        if (current !== null) {
          if (!unavailable(timeOf(current))) choose(current);
        } else {
          entry.inputProps.onKeyDown(event);
          request(false);
        }
      } else if (key === 'Tab' && open) {
        request(false);
      } else entry.inputProps.onKeyDown(event);
    };
    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      // Text that is typed is no longer the row's: Enter reads it.
      setActive(null);
      entry.inputProps.onChange(event);
    };
    // Presses on the button and on the list leave the focus in the input.
    const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();

    return (
      <div
        className={clsx('flg-date-picker flg-time-picker', className)}
        style={style}
        data-size={size}
        data-invalid={dataAttr(invalid)}
        data-disabled={dataAttr(disabled)}
      >
        {/* The frame only forwards presses to the input; keyboard users reach the input directly. */}
        {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
        <div
          ref={frameRef}
          className="flg-input"
          data-size={size}
          data-invalid={dataAttr(invalid)}
          data-disabled={dataAttr(disabled)}
          onMouseDown={focusInput}
        >
          {hasContent(startContent) ? (
            <span className="flg-input-adornment">{startContent}</span>
          ) : null}
          <input
            {...rest}
            ref={mergedRef}
            type="text"
            role="combobox"
            form={form}
            id={fieldProps.id}
            autoComplete="off"
            aria-autocomplete="none"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={current === null ? undefined : timeOptionId(listId, current)}
            placeholder={placeholder ?? timePattern(locale, options)}
            value={entry.inputProps.value}
            required={fieldProps.required}
            disabled={disabled}
            readOnly={readOnly}
            aria-describedby={fieldProps['aria-describedby']}
            aria-invalid={fieldProps['aria-invalid']}
            onChange={composeEventHandlers(onChange, handleChange)}
            onKeyDown={composeEventHandlers(onKeyDown, handleKeyDown)}
            onBlur={composeEventHandlers(onBlur, entry.inputProps.onBlur)}
          />
          <button
            ref={buttonRef}
            type="button"
            className="flg-date-picker-button"
            tabIndex={-1}
            aria-label={labels?.openList ?? 'Choose time'}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={listId}
            aria-disabled={readOnly || undefined}
            disabled={disabled}
            // Leaving from the button is leaving the TimePicker too: a user who types and tabs past
            // the button has left it.
            onBlur={entry.inputProps.onBlur}
            onMouseDown={keepFocus}
            onPointerDown={press.onPointerDown}
            onPointerCancel={press.onPointerCancel}
            onClick={press.onClick}
          >
            {CLOCK}
          </button>
        </div>
        {/* `form` goes here too: a picker outside its form submits the time there, beside the text. */}
        <input
          ref={hiddenRef}
          type="hidden"
          name={name}
          form={form}
          value={value ?? ''}
          disabled={disabled}
        />
        <TimeList
          ref={contentRef}
          id={listId}
          popover="auto"
          aria-label={labels?.list ?? 'Choose time'}
          slots={open ? slots : NO_SLOTS}
          value={value}
          active={current}
          locale={locale}
          hourCycle={hourCycle}
          // A scroller is a Tab stop in Firefox: Tab from the input would land here and the list would
          // send the focus back. The input keeps the focus, so the list is never one.
          tabIndex={-1}
          isUnavailable={(slot) => unavailable(timeOf(slot))}
          onChoose={choose}
          onMouseDown={keepFocus}
        />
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
