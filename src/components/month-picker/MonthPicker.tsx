'use client';

import { clsx } from 'clsx';
import { forwardRef, useMemo } from 'react';
import type {
  CSSProperties,
  InputHTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from 'react';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import {
  formatMonth,
  isoMonthOf,
  isUnavailable,
  monthPattern,
  parseMonth,
  todayIso,
} from '../../internal/date';
import { checkedIso, checkedLimits } from '../../internal/date-props';
import { markAsFieldControl } from '../../internal/field-context';
import { CalendarIcon } from '../../internal/icons';
import { Leaving } from '../../internal/leaving-frame';
import { PickerFrame } from '../../internal/picker-frame';
import { isComposing } from '../../internal/roving';
import { pressedCell, usePickerDialog } from '../../internal/use-picker-dialog';
import { usePickerField } from '../../internal/use-picker-field';
import { MonthGrid } from './month-grid';

/** The words the MonthPicker says itself; translate them with the page. */
export interface MonthPickerLabels {
  /** The name of the button. Default `"Choose month"`. */
  openPicker?: string;
  /** The name of the popup. Default `"Choose month"`. */
  dialog?: string;
  /** Default `"Previous year"`. */
  previousYear?: string;
  /** Default `"Next year"`. */
  nextYear?: string;
  /** What is said of text that is no month. Default `"Invalid month"`. */
  invalidMonth?: string;
  /** What is said of a month outside `min` and `max`, or one `isMonthUnavailable` marks. Default `"This month is not available"`. */
  unavailableMonth?: string;
}

export interface MonthPickerProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max'
> {
  /** The chosen month, `'YYYY-MM'`; `null` is no month. Pass it with `onValueChange` to control it. */
  value?: string | null;
  /** The chosen month at first, when `value` is not controlled. */
  defaultValue?: string;
  /**
   * Called with the month the user chooses, typed or picked, or `null` when they empty the text. Not
   * called when the parent changes `value`.
   */
  onValueChange?: (value: string | null) => void;
  /** Whether the popup is open. Pass it with `onOpenChange` to control it. */
  open?: boolean;
  /** Whether the popup starts open, when `open` is not controlled. */
  defaultOpen?: boolean;
  /** Called with the new state whenever the popup opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** The first month that can be chosen, `'YYYY-MM'`. */
  min?: string;
  /** The last month that can be chosen, `'YYYY-MM'`. */
  max?: string;
  /** Marks a month that cannot be chosen, for example a pay period that is already closed. */
  isMonthUnavailable?: (month: string) => boolean;
  /**
   * BCP 47 locale of the text (its order of month and year, and its placeholder) and of the names of
   * the months. Default `"en-US"`.
   */
  locale?: string;
  /**
   * Today, `'YYYY-MM-DD'`; its month is the current month. Without it today is read from the clock when
   * the popup opens. Pass it in tests and demos so that nothing changes with the day they run.
   */
  today?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Shown before the text, as an Input's: for example an icon or a small button. Decorative unless it is interactive. */
  startContent?: ReactNode;
  /** Marks the value as wrong. Inside a Field with an error this is already true. */
  invalid?: boolean;
  /** The words of the button, the popup and the messages. */
  labels?: MonthPickerLabels;
  /** On the element around the input. */
  className?: string;
  /** On the element around the input. */
  style?: CSSProperties;
}

const CALENDAR = <CalendarIcon />;

/** The button with the tab stop, where the focus goes when the popup opens. */
const FOCUS_SELECTOR = 'button[data-month][tabindex="0"]';

/** `value` as it is, or undefined with a warning that names the prop when it is not a month. */
const checked = (name: string, value: string | null | undefined) =>
  checkedIso('MonthPicker', name, value, 'month');

/** What the hidden input holds: the month as it is, or nothing. */
const hiddenText = (month: string | null) => month ?? '';

/**
 * A text input that reads a month typed in the order of its locale (`11/2026`, `2026-11`, `11.2026`),
 * with a button that opens the twelve months of a year under it, and a hidden input that takes the
 * month to a form as `'YYYY-MM'`. `ref` is the text input; `className` and `style` go on the element
 * around it.
 */
export const MonthPicker = markAsFieldControl(
  forwardRef<HTMLInputElement, MonthPickerProps>(function MonthPicker(props, ref) {
    const {
      value: valueProp,
      defaultValue,
      onValueChange,
      open: openProp,
      defaultOpen = false,
      onOpenChange,
      min: minProp,
      max: maxProp,
      isMonthUnavailable,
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

    // A month that cannot be read is left out, so a typo shows a picker without it, not none.
    const { min, max } = checkedLimits('MonthPicker', minProp, maxProp, 'month');
    const todayGiven = checkedIso('MonthPicker', 'today', todayProp);
    const defaultMonth = checked('defaultValue', defaultValue) ?? null;

    // Months compare as text the way dates do, so the rule of a date control holds for a month.
    const unavailable = (month: string) =>
      isUnavailable(month, { min, max, isDateUnavailable: isMonthUnavailable });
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
      name: 'MonthPicker',
      ref,
      // `null` is a controlled picker without a month; `undefined` leaves the value to the picker.
      value: valueProp === undefined ? undefined : (checked('value', valueProp) ?? null),
      defaultValue: defaultMonth,
      onValueChange,
      open: openProp,
      defaultOpen,
      onOpenChange,
      entry: {
        textOf: (month) => (month === null ? '' : formatMonth(month, locale)),
        // The text of the value it holds is the entry's to read; this is any other text.
        read: (text) => {
          const month = parseMonth(text, locale);
          if (month === null) return { fault: 'invalid' };
          return unavailable(month) ? { fault: 'unavailable' } : { value: month };
        },
        // A value that changes brings its text with it, and so does a locale.
        syncKey: locale,
        limits: [min, max, isMonthUnavailable],
        messages: {
          invalid: labels?.invalidMonth ?? 'Invalid month',
          unavailable: labels?.unavailableMonth ?? 'This month is not available',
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
      // A form reset closes the popup.
      closesOnReset: true,
    });
    // --- Opening: the button, or Alt+ArrowDown. The text that waits is read first, so the popup opens
    // on its year (text that cannot be read leaves the year of the value, or today's). Today is read
    // from the clock as it opens, unless `today` is given.
    const dialog = usePickerDialog({
      popover: { open, request, report, contentRef, pendingToggle },
      frameRef,
      restoreFocusTo: () => inputRef.current,
      canOpen: !disabled && !readOnly,
      beforeOpen: entry.readPending,
      today: { given: todayGiven, read: todayIso },
      focusSelector: FOCUS_SELECTOR,
    });
    const pattern = useMemo(() => monthPattern(locale), [locale]);

    // --- The text. Alt+ArrowDown opens the popup; the other keys are the entry's.
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      // Keys that pick or move through a composition belong to the input method.
      if (isComposing(event)) return;
      if (dialog.openKey(event)) return;
      entry.inputProps.onKeyDown(event);
    };

    // --- The popup.
    // A month pressed is chosen, the one already chosen too: `commit` finds it equal and reports
    // nothing, and the popup closes, a way out for the pointer. A month that cannot be chosen is
    // `aria-disabled`, and a press on it does nothing, the chosen one too when it is out of reach.
    const handlePopupClick = (event: MouseEvent<HTMLDivElement>) => {
      const month = pressedCell(event.target, 'month');
      if (month === null) return;
      // A popup opened by `open` or `defaultOpen` can show while read-only; a month pressed in it
      // changes nothing, as typing does not.
      if (readOnly) return;
      entry.commit(month);
      inputRef.current?.focus({ preventScroll: true });
      request(false);
    };

    return (
      <PickerFrame
        className={clsx('flg-month-picker', className)}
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
          placeholder: placeholder ?? pattern,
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
          'aria-label': labels?.openPicker ?? 'Choose month',
          ...dialog.button,
          'aria-disabled': readOnly || undefined,
          // Leaving from the button is leaving the MonthPicker too: a user who types and tabs past the
          // button has left it.
          onBlur: entry.inputProps.onBlur,
          onMouseDown: markButtonPress,
          children: CALENDAR,
        }}
        hiddenRef={hiddenRef}
        name={name}
        form={form}
        hiddenValue={hiddenText(value)}
        error={ownError}
        region={region}
      >
        <Leaving of={contentRef} open={open}>
          {/* The click is a month's, a button of the grid inside; its keys are the grid's. */}
          {/* jsx-a11y cannot see role="dialog" through the dialog.popup spread. */}
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
          <div
            {...dialog.popup}
            aria-label={labels?.dialog ?? 'Choose month'}
            className="flg-surface flg-date-picker-popup"
            onClick={handlePopupClick}
            onBlur={popupBlur}
          >
            {open ? (
              <MonthGrid
                value={value}
                todayMonth={dialog.today && isoMonthOf(dialog.today)}
                min={min}
                max={max}
                isMonthUnavailable={isMonthUnavailable}
                locale={locale}
                labels={{
                  previousYear: labels?.previousYear ?? 'Previous year',
                  nextYear: labels?.nextYear ?? 'Next year',
                }}
              />
            ) : null}
          </div>
        </Leaving>
      </PickerFrame>
    );
  }),
);
