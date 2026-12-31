'use client';

import { clsx } from 'clsx';
import { forwardRef, useId, useMemo, useState } from 'react';
import type {
  ChangeEvent,
  CSSProperties,
  InputHTMLAttributes,
  KeyboardEvent,
  ReactNode,
} from 'react';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import { checkedLimits, checkedTime, checkedTimeOptions } from '../../internal/date-props';
import { markAsFieldControl } from '../../internal/field-context';
import { ClockIcon } from '../../internal/icons';
import { Leaving } from '../../internal/leaving-frame';
import { staggerIn } from '../../internal/motion';
import { PickerFrame } from '../../internal/picker-frame';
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
import { useFloating } from '../../internal/use-floating';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { usePickerField } from '../../internal/use-picker-field';
import { usePopover } from '../../internal/use-popover';
import { useTriggerPress } from '../../internal/use-popover-trigger';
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

/** What the hidden input holds: the time as it is, or nothing. */
const hiddenText = (time: string | null) => time ?? '';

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

    // A prop that makes no sense is replaced by its default, with a warning that says which.
    const {
      step,
      precision,
      hourCycle: hourCycleGiven,
    } = checkedTimeOptions('TimePicker', {
      step: stepProp,
      hourCycle: hourCycleProp,
      precision: precisionProp,
    });
    const hourCycle = hourCycleOf(locale, hourCycleGiven);
    const options = { hourCycle, precision };

    // A time that cannot be read is left out, so a typo shows a picker without it, not none.
    const { min, max } = checkedLimits('TimePicker', minProp, maxProp, 'time');
    const defaultTime = checked('defaultValue', defaultValue) ?? null;

    const listId = useId();
    const unavailable = (time: string) =>
      isTimeUnavailableIn(time, { min, max, isTimeUnavailable });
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
    } = usePickerField<string>({
      name: 'TimePicker',
      ref,
      // `null` is a controlled picker without a time; `undefined` leaves the value to the picker.
      value: valueProp === undefined ? undefined : (checked('value', valueProp) ?? null),
      defaultValue: defaultTime,
      onValueChange,
      open: openProp,
      defaultOpen,
      onOpenChange,
      entry: {
        equals: (a, b) => compareTime(a, b) === 0,
        textOf: (time) => (time === null ? '' : formatTime(time, locale, options)),
        // The text of the value it holds is the entry's to read; this is any other text.
        read: (text) => {
          const time = parseTime(text, locale, { precision });
          if (time === null) return { fault: 'invalid' };
          return unavailable(time) ? { fault: 'unavailable' } : { value: time };
        },
        // A value that changes brings its text with it, and so does anything that writes it.
        syncKey: `${locale}|${hourCycle}|${precision}`,
        limits: [min, max, isTimeUnavailable],
        messages: {
          invalid: labels?.invalidTime ?? 'Invalid time',
          unavailable: labels?.unavailableTime ?? 'This time is not available',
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
      // A form reset closes the list.
      closesOnReset: true,
    });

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
        staggerIn(list);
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
      <PickerFrame
        className={clsx('flg-time-picker', className)}
        style={style}
        size={size}
        invalid={invalid}
        disabled={disabled}
        frameRef={frameRef}
        startContent={startContent}
        input={{
          ...rest,
          ref: mergedRef,
          role: 'combobox',
          id: fieldProps.id,
          'aria-autocomplete': 'none',
          'aria-expanded': open,
          'aria-controls': listId,
          'aria-activedescendant': current === null ? undefined : timeOptionId(listId, current),
          placeholder: placeholder ?? timePattern(locale, options),
          value: entry.inputProps.value,
          required: fieldProps.required,
          readOnly,
          'aria-describedby': fieldProps['aria-describedby'],
          'aria-invalid': fieldProps['aria-invalid'],
          onChange: composeEventHandlers(onChange, handleChange),
          onKeyDown: composeEventHandlers(onKeyDown, handleKeyDown),
          onBlur: composeEventHandlers(onBlur, entry.inputProps.onBlur),
        }}
        button={{
          ref: buttonRef,
          tabIndex: -1,
          'aria-label': labels?.openList ?? 'Choose time',
          'aria-haspopup': 'listbox',
          'aria-expanded': open,
          'aria-controls': listId,
          'aria-disabled': readOnly || undefined,
          // Leaving from the button is leaving the TimePicker too: a user who types and tabs past
          // the button has left it.
          onBlur: entry.inputProps.onBlur,
          onMouseDown: keepFocus,
          onPointerDown: press.onPointerDown,
          onPointerCancel: press.onPointerCancel,
          onClick: press.onClick,
          children: CLOCK,
        }}
        hiddenRef={hiddenRef}
        name={name}
        form={form}
        hiddenValue={hiddenText(value)}
        error={ownError}
        region={region}
      >
        <Leaving of={contentRef} open={open}>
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
            // A scroller is a Tab stop in Firefox: Tab from the input would land here and the list
            // would send the focus back. The input keeps the focus, so the list is never one.
            tabIndex={-1}
            isUnavailable={(slot) => unavailable(timeOf(slot))}
            onChoose={choose}
            onMouseDown={keepFocus}
          />
        </Leaving>
      </PickerFrame>
    );
  }),
);
