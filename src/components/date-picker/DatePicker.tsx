'use client';

import { forwardRef, useId, useRef, useState } from 'react';
import type {
  CSSProperties,
  InputHTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from 'react';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import { datePattern, formatDate, isUnavailable, parseDate, todayIso } from '../../internal/date';
import { checkedIso, checkedLimits } from '../../internal/date-props';
import { markAsFieldControl } from '../../internal/field-context';
import { CalendarIcon } from '../../internal/icons';
import { PickerFrame } from '../../internal/picker-frame';
import { isComposing } from '../../internal/roving';
import { useFloating } from '../../internal/use-floating';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { usePickerField } from '../../internal/use-picker-field';
import { usePopover } from '../../internal/use-popover';
import { useTriggerPress } from '../../internal/use-popover-trigger';
import { Calendar } from '../calendar/Calendar';
import type { CalendarLabels } from '../calendar/Calendar';

/** The words the DatePicker says itself, and the ones of its calendar; translate them with the page. */
export interface DatePickerLabels extends CalendarLabels {
  /** The name of the calendar button. Default `"Choose date"`. */
  openCalendar?: string;
  /** The name of the calendar's dialog. Default `"Choose date"`. */
  dialog?: string;
  /** What is said of text that is no date. Default `"Invalid date"`. */
  invalidDate?: string;
  /** What is said of a date outside `min` and `max`, or one `isDateUnavailable` marks. Default `"This date is not available"`. */
  unavailableDate?: string;
}

export interface DatePickerProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max'
> {
  /** The chosen date, `'YYYY-MM-DD'`; `null` is no date. Pass it with `onValueChange` to control it. */
  value?: string | null;
  /** The chosen date at first, when `value` is not controlled. */
  defaultValue?: string;
  /**
   * Called with the date the user chooses, typed or picked, or `null` when they empty the text. Not
   * called when the parent changes `value`.
   */
  onValueChange?: (value: string | null) => void;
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
  /** Marks a date that cannot be chosen, for example a day that is fully booked. */
  isDateUnavailable?: (date: string) => boolean;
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
  size?: 'sm' | 'md' | 'lg';
  /** Shown before the text, as an Input's: for example an icon or a small button. Decorative unless it is interactive. */
  startContent?: ReactNode;
  /** Marks the value as wrong. Inside a Field with an error this is already true. */
  invalid?: boolean;
  /** The words of the button, the dialog and the calendar. */
  labels?: DatePickerLabels;
  /** On the element around the input. */
  className?: string;
  /** On the element around the input. */
  style?: CSSProperties;
}

const CALENDAR = <CalendarIcon />;

/** `value` as it is, or undefined with a warning that names the prop when it is not a date. */
const checked = (name: string, value: string | null | undefined) =>
  checkedIso('DatePicker', name, value);

/** What the hidden input holds: the date as it is, or nothing. */
const hiddenText = (date: string | null) => date ?? '';

/**
 * A text input that reads a date typed in the order of its locale, with a calendar button that opens a
 * calendar under it, and a hidden input that takes the ISO date to a form. Dates are ISO strings
 * (`'2026-11-14'`), never `Date`s. `ref` is the text input; `className` and `style` go on the element
 * around it.
 */
export const DatePicker = markAsFieldControl(
  forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(props, ref) {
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

    // A date that cannot be read is left out, so a typo shows a picker without it, not none.
    const { min, max } = checkedLimits('DatePicker', minProp, maxProp);
    const todayGiven = checked('today', todayProp);
    const defaultDate = checked('defaultValue', defaultValue) ?? null;

    const unavailable = (date: string) => isUnavailable(date, { min, max, isDateUnavailable });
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
      name: 'DatePicker',
      ref,
      // `null` is a controlled picker without a date; `undefined` leaves the value to the picker.
      value: valueProp === undefined ? undefined : (checked('value', valueProp) ?? null),
      defaultValue: defaultDate,
      onValueChange,
      open: openProp,
      defaultOpen,
      onOpenChange,
      entry: {
        textOf: (date) => (date === null ? '' : formatDate(date, locale)),
        // The text of the value it holds is the entry's to read; this is any other text.
        read: (text) => {
          const date = parseDate(text, locale);
          if (date === null) return { fault: 'invalid' };
          return unavailable(date) ? { fault: 'unavailable' } : { value: date };
        },
        // A value that changes brings its text with it, and so does a locale.
        syncKey: locale,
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
      closesOnReset: false,
    });
    const popupId = useId();

    // The calendar reads the clock for today only after it mounts, which is after the focus should
    // have gone into its grid. An open DatePicker reads the clock first and hands the day down, so
    // that the grid has today on it when the focus goes in.
    const [clock, setClock] = useState<string | null>(null);
    useIsoLayoutEffect(() => {
      if (open && todayGiven === undefined) setClock(todayIso());
    }, [open, todayGiven]);
    // The day that has the tab stop, which is where the focus goes: the chosen day, else today.
    const focusGrid = () => {
      const target = contentRef.current?.querySelector<HTMLElement>(
        'button[data-date][tabindex="0"]',
      );
      target?.focus({ preventScroll: true });
      return target != null;
    };
    // Set when the popup showed before its grid was drawn (opened by the parent, with no date and no
    // `today` yet): the render that brings the clock finishes the job.
    const focusWanted = useRef(false);
    useIsoLayoutEffect(() => {
      if (!open) focusWanted.current = false;
      else if (focusWanted.current && focusGrid()) focusWanted.current = false;
      // The grid appears with the clock; the open state resets the flag.
    }, [open, clock]);

    // --- Opening: the button, or Alt+ArrowDown. The text that waits is read first, so the calendar
    // opens on its month (text that cannot be read leaves the month of the value, or today's).
    const openCalendar = () => {
      if (disabled || readOnly) return;
      // Text that cannot be read is not judged here: the user has not left it, and the calendar
      // opens on the month of the value.
      entry.readPending();
      request(true);
    };
    // A press on the button light-dismisses an open popup before the click arrives: it closes it.
    const press = useTriggerPress(open, (wasOpen) => {
      if (wasOpen) request(false);
      else openCalendar();
    });

    // A press on the input while the popup is open light-dismisses it too, and focus goes back to
    // the input, which is `restoreFocusTo`: nothing else to do for it here.
    usePopover(contentRef, {
      open,
      onOpenChange: report,
      pendingToggle,
      restoreFocusTo: () => inputRef.current,
      onShown: () => {
        focusWanted.current = !focusGrid();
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

    // --- The text. Alt+ArrowDown opens the calendar; the other keys are the entry's.
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      // Keys that pick or move through a composition belong to the input method.
      if (isComposing(event)) return;
      if (event.key === 'ArrowDown' && event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        if (!open) openCalendar();
      } else entry.inputProps.onKeyDown(event);
    };

    // --- The popup.
    // A day pressed is chosen, the one already chosen too: the Calendar reports only a change of
    // value, and a popup that stays open on the chosen day would be no way out for the pointer. A
    // day that cannot be chosen is `aria-disabled`, and a press on it does nothing.
    const handlePopupClick = (event: MouseEvent<HTMLDivElement>) => {
      const target = (event.target as Element).closest<HTMLElement>('button[data-date]');
      const date = target?.dataset.date;
      if (!date || target.getAttribute('aria-disabled') === 'true') return;
      // A popup opened by `open` or `defaultOpen` can show while read-only; a day pressed in it
      // changes nothing, as typing does not.
      if (readOnly) return;
      entry.commit(date);
      inputRef.current?.focus({ preventScroll: true });
      request(false);
    };

    return (
      <PickerFrame
        className={className}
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
          placeholder: placeholder ?? datePattern(locale),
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
          'aria-label': labels?.openCalendar ?? 'Choose date',
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-controls': popupId,
          'aria-disabled': readOnly || undefined,
          // Leaving from the button is leaving the DatePicker too: a user who types and tabs past the
          // button has left it.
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
          aria-label={labels?.dialog ?? 'Choose date'}
          className="flg-surface flg-date-picker-popup"
          onClick={handlePopupClick}
          onBlur={popupBlur}
        >
          {open ? (
            <Calendar
              value={value}
              min={min}
              max={max}
              isDateUnavailable={isDateUnavailable}
              weekStartsOn={weekStartsOn}
              locale={locale}
              today={todayGiven ?? clock ?? undefined}
              labels={labels}
            />
          ) : null}
        </div>
      </PickerFrame>
    );
  }),
);
