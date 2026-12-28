'use client';

import { clsx } from 'clsx';
import { forwardRef, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { dataAttr } from '../../internal/data-attr';
import {
  FieldContext,
  markAsFieldGroup,
  useFieldContext,
  useFieldProps,
} from '../../internal/field-context';
import { hasContent } from '../../internal/has-content';
import { StarIcon } from '../../internal/icons';
import { mergeRefs } from '../../internal/merge-refs';
import { pop } from '../../internal/motion';
import { useControllableState } from '../../internal/use-controllable-state';
import { useFormReset } from '../../internal/use-form-reset';
import { useRequireName } from '../../internal/use-require-name';
import { devWarn } from '../../internal/warn';
import { withDefaults } from '../../internal/with-defaults';
import { fillOf, ratingSteps, snapToStep, valueAtPointer } from './rating-steps';
import type { RatingPrecision } from './rating-steps';

/** The words a Rating says; translate them here. */
export interface RatingLabels {
  /** The name of the radio of level `n`; `valueLabel` is the word of that level when there is one. */
  value: (n: number, max: number, valueLabel?: string) => string;
  /**
   * The name of a read-only Rating, built from its value. A caller's own `aria-label` replaces it, so
   * to translate the name, pass this and leave `aria-label` out. The default writes the value rounded
   * to at most one decimal; yours gets the raw value.
   */
  readOnly: (value: number, max: number) => string;
  /** The name of a read-only Rating that has no value. */
  noValue: string;
}

/**
 * The star just chosen swells: what is drawn of it, and not the star itself, whose radio would lie
 * over the edge of the star before it for a moment and take a press meant for that one.
 */
function swell(star: Element | null) {
  star?.querySelectorAll('.flg-rating-shape').forEach((shape) => pop(shape));
  // The fill of a star is its `::after` (rating.css); an icon of the caller's has none.
  if (!star?.hasAttribute('data-icon')) pop(star, '::after');
}

export type RatingProps = Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> & {
  /** The level, for a controlled Rating. `null` is not rated; leave it `undefined` for an uncontrolled one. */
  value?: number | null;
  /** The level at first, for an uncontrolled Rating. `0` is not rated. */
  defaultValue?: number;
  /** Called with the level the user chooses, or `null` when they clear it. */
  onValueChange?: (value: number | null) => void;
  /** How many stars. A whole number, default 5. */
  max?: number;
  /** The step of a level the user chooses: a whole star or a half. Default 1. */
  precision?: RatingPrecision;
  /**
   * Shows the value as an image with a name ("Rated 4.3 out of 5"), not as radios. An `aria-label` of
   * your own replaces that name; to translate it, use `labels.readOnly` instead.
   */
  readOnly?: boolean;
  disabled?: boolean;
  /** A second press on the chosen level (or Space on it) clears it to `null`. Default `true`. */
  allowClear?: boolean;
  /** The word of each star ("Poor" … "Excellent"), shown beside the stars under the pointer or when chosen. */
  valueLabels?: readonly string[];
  /** A shape in place of the star, drawn in `currentColor`. */
  icon?: ReactNode;
  /** Default `"md"`. */
  size?: 'sm' | 'md' | 'lg';
  /** The form field name shared by every radio (the hidden input while read-only). Generated when omitted. */
  name?: string;
  /** The id of the `<form>` the Rating belongs to, for one outside it. Every radio has it. */
  form?: string;
  required?: boolean;
  invalid?: boolean;
  /**
   * Default English words; any of them can be replaced. `readOnly` and `noValue` name a read-only
   * Rating; an `aria-label` you pass takes their place.
   */
  labels?: Partial<RatingLabels>;
};

const DEFAULT_LABELS: RatingLabels = {
  value: (n, max, word) =>
    word ? `${n} out of ${max} stars, ${word}` : `${n} out of ${max} stars`,
  // An average has every digit of a division; the picture reads the one decimal it draws.
  readOnly: (v, max) => `Rated ${Math.round(v * 10) / 10} out of ${max}`,
  noValue: 'Not rated',
};

/**
 * A level given as `value` or `defaultValue`: `null` when not rated, else clamped into the stars and,
 * for input, rounded to the nearest step. `0`, and a level that rounds to it, is not rated.
 */
function readLevel(
  given: number | null | undefined,
  prop: 'value' | 'defaultValue',
  max: number,
  precision: RatingPrecision,
  readOnly: boolean,
): number | null {
  if (given === undefined || given === null) return null;
  if (typeof given !== 'number' || !Number.isFinite(given)) {
    devWarn(`<Rating> ${prop} is not a finite number; it is read as not rated.`);
    return null;
  }
  const inside = given >= 0 && given <= max;
  if (!inside)
    devWarn(`<Rating> ${prop} is outside the range of the stars; it is clamped into it.`);
  // Read-only shows an average as it is (4.3); input takes only the levels a radio has.
  const level = readOnly ? Math.min(Math.max(given, 0), max) : snapToStep(given, max, precision);
  if (inside && level !== given) {
    devWarn(`<Rating> ${prop} is not a multiple of precision; it is rounded to the nearest step.`);
  }
  return level > 0 ? level : null;
}

/**
 * A row of stars to rate something: native radios, so the arrow keys, Tab and the form work as they
 * do for a RadioGroup. The stars fill to the level under the pointer before a press; a second press
 * on the chosen level, or Space on it, clears it. Read-only, it is an image named for its value.
 */
export const Rating = markAsFieldGroup(
  forwardRef<HTMLDivElement, RatingProps>(function Rating(
    {
      value: valueProp,
      defaultValue,
      onValueChange,
      max: maxProp = 5,
      precision: precisionProp = 1,
      readOnly = false,
      disabled: disabledProp,
      allowClear = true,
      valueLabels,
      icon,
      size: sizeProp = 'md',
      name,
      form,
      required: requiredProp,
      invalid: invalidProp,
      labels,
      className,
      ...props
    },
    ref,
  ) {
    const words = withDefaults(DEFAULT_LABELS, labels);

    const max = Number.isInteger(maxProp) && maxProp >= 1 ? maxProp : 5;
    if (max !== maxProp) devWarn('<Rating> max is a whole number of 1 or more; 5 is used.');
    const precision: RatingPrecision =
      precisionProp === 1 || precisionProp === 0.5 ? precisionProp : 1;
    if (precision !== precisionProp) devWarn('<Rating> precision is 1 or 0.5; 1 is used.');
    const size = sizeProp === 'sm' || sizeProp === 'md' || sizeProp === 'lg' ? sizeProp : 'md';
    if (size !== sizeProp) devWarn("<Rating> size is 'sm', 'md' or 'lg'; 'md' is used.");
    if (valueLabels !== undefined && valueLabels.length !== max) {
      devWarn('<Rating> valueLabels does not have max words; a star past its end has no word.');
    }
    if (readOnly && onValueChange !== undefined) {
      devWarn('<Rating> onValueChange is never called while readOnly.');
    }

    const field = useFieldContext();
    // Only a Rating that is the Field's direct child is the one the Field labels.
    const labelled = field?.labelMode === 'group';
    if (field?.labelMode === 'for' && field.labelId !== undefined) {
      devWarn(
        'Rating is inside a Field but is not its direct child, so the Field cannot label it. ' +
          'Make Rating the direct child of Field.',
      );
    }
    // An unlabelled Rating keeps its own id below, so the Field never sees it.
    const { invalid, required, disabled, id, ...groupProps } = useFieldProps({
      ...props,
      id: labelled ? props.id : undefined,
      invalid: invalidProp,
      required: requiredProp,
      disabled: disabledProp,
    });
    // A read-only Rating is an image named for its value, so it needs no name of its own.
    useRequireName(
      {
        'aria-label': props['aria-label'],
        'aria-labelledby': props['aria-labelledby'] ?? (labelled ? field.labelId : undefined),
      },
      'Rating',
      { active: !readOnly },
    );

    const controlled = valueProp !== undefined;
    // Read only when used, so a default next to a value warns about nothing.
    const fallback = controlled
      ? null
      : readLevel(defaultValue, 'defaultValue', max, precision, readOnly);
    const [current, setValue, resetValue] = useControllableState<number | null>({
      value: controlled ? readLevel(valueProp, 'value', max, precision, readOnly) : undefined,
      defaultValue: fallback,
      onChange: onValueChange,
      name: 'Rating',
    });
    // The level under the pointer, shown in place of the value until the pointer leaves.
    const [preview, setPreview] = useState<number | null>(null);
    const previewing = !readOnly && !disabled && preview !== null;
    const shown = previewing ? preview : current;

    const generatedName = useId();
    const groupName = name ?? generatedName;

    // The browser puts each radio back to the `checked` attribute React wrote at mount, which may
    // not be the value the Rating holds after the reset (a controlled one, or a default that
    // changed), and React does not render again when the value stays the same.
    const rootRef = useRef<HTMLDivElement>(null);
    useFormReset(
      rootRef,
      () => {
        setPreview(null);
        resetValue(fallback);
        const held = controlled ? current : fallback;
        rootRef.current
          ?.querySelectorAll<HTMLInputElement>('input.flg-rating-input')
          .forEach((input) => {
            input.checked = held !== null && input.value === String(held);
          });
      },
      form,
    );
    const mergedRef = useMemo(() => mergeRefs(rootRef, ref), [ref]);

    // A press on another level checks its radio and changes the value through `onChange`. A
    // browser sends no press to a disabled radio; the check keeps a click sent by a script out too.
    // Either change drops the preview, so the stars show it at once (an arrow key, or a clear with
    // the pointer still over the star); the next move of the pointer brings the preview back.
    const choose = (step: number) => {
      if (disabled) return;
      setPreview(null);
      setValue(step);
    };
    // A press on the chosen level clears it: its radio was already checked, so it has no `onChange`.
    const clear = (step: number): boolean => {
      if (!allowClear || disabled || step !== current) return false;
      setPreview(null);
      setValue(null);
      return true;
    };
    // A browser moves the choice with an arrow key by clicking the radio it moves to, once the
    // keydown has gone through the page. That click can land on the chosen level (from a radio that
    // is not chosen, in Chromium, Firefox and WebKit; in Firefox on a group of one star too), and is
    // no second press. It comes before any other task, so the keydown marks the task it runs in.
    const arrowing = useRef(false);
    const spaceCleared = useRef(false);
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, step: number) => {
      // Space on the chosen level is its second press; on another, the browser's. A held Space
      // repeats its keydown: after it cleared the level, the repeats must not let the browser
      // choose it again on keyup.
      if (event.key === ' ') {
        if (!event.repeat) spaceCleared.current = clear(step);
        if (spaceCleared.current) event.preventDefault();
      }
      if (!event.key.startsWith('Arrow')) return;
      arrowing.current = true;
      setTimeout(() => {
        arrowing.current = false;
      }, 0);
    };
    const handlePointerMove = (event: PointerEvent<HTMLSpanElement>) => {
      if (event.pointerType === 'touch' || disabled) return;
      const star = (event.target as Element).closest('.flg-rating-star');
      const index = star ? Array.from(event.currentTarget.children).indexOf(star) : -1;
      if (!star || index < 0) return;
      const rect = star.getBoundingClientRect();
      setPreview(valueAtPointer(event.clientX - rect.left, rect.width, index, precision));
    };

    const custom = hasContent(icon);
    const shape = custom ? (
      <>
        <span className="flg-rating-shape" aria-hidden="true">
          {icon}
        </span>
        <span className="flg-rating-shape" aria-hidden="true" data-fill="">
          {icon}
        </span>
      </>
    ) : (
      <StarIcon className="flg-rating-shape" />
    );
    const wordOf = (level: number | null) =>
      level === null ? undefined : valueLabels?.[Math.ceil(level) - 1];
    const steps = ratingSteps(max, precision);
    const perStar = steps.length / max;
    const hovered = previewing ? Math.ceil(preview) - 1 : -1;

    const stars = Array.from({ length: max }, (_, index) => {
      const fill = fillOf(shown, index);
      return (
        <span
          key={index}
          className="flg-rating-star"
          style={{ '--flg-rating-fill': fill } as CSSProperties}
          data-filled={dataAttr(fill > 0)}
          data-hovered={dataAttr(index === hovered)}
          data-icon={dataAttr(custom)}
        >
          {shape}
          {readOnly
            ? null
            : steps.slice(index * perStar, (index + 1) * perStar).map((step, part) => (
                <input
                  key={step}
                  type="radio"
                  className="flg-rating-input"
                  name={groupName}
                  value={String(step)}
                  form={form}
                  required={required}
                  disabled={disabled}
                  checked={current === step}
                  data-half={perStar === 2 ? (part === 0 ? 'start' : 'end') : undefined}
                  aria-label={words.value(step, max, wordOf(step))}
                  onChange={(event) => {
                    choose(step);
                    swell(event.currentTarget.closest('.flg-rating-star'));
                  }}
                  onClick={() => {
                    if (!arrowing.current) clear(step);
                  }}
                  onKeyDown={(event) => handleKeyDown(event, step)}
                />
              ))}
        </span>
      );
    });

    if (readOnly) {
      return (
        <div
          ref={mergedRef}
          className={clsx('flg-rating', className)}
          role="img"
          aria-label={current === null ? words.noValue : words.readOnly(current, max)}
          data-readonly=""
          data-size={size}
          {...props}
        >
          <span className="flg-rating-stars">{stars}</span>
          {name === undefined ? null : (
            <input type="hidden" name={name} value={current ?? ''} form={form} />
          )}
        </div>
      );
    }

    const word = wordOf(shown);
    return (
      <div
        ref={mergedRef}
        role="radiogroup"
        className={clsx('flg-rating', className)}
        data-size={size}
        data-invalid={dataAttr(invalid)}
        data-disabled={dataAttr(disabled)}
        aria-labelledby={labelled ? field.labelId : undefined}
        aria-required={required || undefined}
        {...groupProps}
        id={labelled ? id : props.id}
      >
        {/* The Field belongs to the Rating, not to something drawn inside one of its stars. */}
        <FieldContext.Provider value={null}>
          <span
            className="flg-rating-stars"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setPreview(null)}
          >
            {stars}
          </span>
          {valueLabels !== undefined && valueLabels.length > 0 ? (
            // Every word keeps its room in one cell, unseen, under the word shown: the cell is as
            // wide as the longest word, so the stars do not move when the word changes (in the
            // middle of a box they would move under the pointer).
            <span className="flg-rating-word" aria-hidden="true">
              {valueLabels.map((one, index) => (
                <span key={index} className="flg-rating-word-room">
                  {one}
                </span>
              ))}
              {word ? (
                <span className="flg-rating-label" aria-hidden="true">
                  {word}
                </span>
              ) : null}
            </span>
          ) : null}
        </FieldContext.Provider>
      </div>
    );
  }),
);
