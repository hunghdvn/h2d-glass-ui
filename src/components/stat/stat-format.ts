import type { ReactNode } from 'react';
import { numberFormat } from '../../internal/intl';
import { devWarn } from '../../internal/warn';

export type StatTrend = 'good' | 'bad' | 'neutral';
export type StatDeltaFormat =
  Intl.NumberFormatOptions | ((delta: number, locale: string) => string);

export interface StatDelta {
  /** Written by the library, never by Intl. */
  sign: '+' | '\u2212' | '';
  /** The magnitude, as the visible chip and labels.increase/decrease write it. */
  amount: string;
  trend: StatTrend;
  arrow: 'up' | 'down' | null;
}

const DEFAULT_DELTA_FORMAT: Intl.NumberFormatOptions = {
  style: 'percent',
  maximumFractionDigits: 1,
};

/** The number with the options, or with none (and a warning) when Intl refuses them. */
function write(
  value: number,
  locale: string,
  options: Intl.NumberFormatOptions | undefined,
  refused: string,
): string {
  try {
    return numberFormat(locale, options).format(value);
  } catch {
    devWarn(refused);
    return numberFormat(locale).format(value);
  }
}

/** A finite number, written as a Stat does. */
function formatStatNumber(
  value: number,
  locale: string,
  format: Intl.NumberFormatOptions | undefined,
): string {
  return write(
    value,
    locale,
    format,
    '<Stat> format is not a set of options Intl.NumberFormat takes; the number is written with none.',
  );
}

/** A finite number written with Intl; null and undefined as `noValue`; anything else as it is. */
export function formatStatValue(
  value: ReactNode,
  locale: string,
  format: Intl.NumberFormatOptions | undefined,
  noValue: string,
): ReactNode {
  if (value === null || value === undefined) return noValue;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      devWarn('<Stat> value is not a finite number; labels.noValue is shown.');
      return noValue;
    }
    return formatStatNumber(value, locale, format);
  }
  return value;
}

/**
 * How many decimals a number is written with, but for the noise of floating point. Null when Intl
 * refuses the format, which `write` says.
 */
function writtenDecimals(
  value: number,
  locale: string,
  format: Intl.NumberFormatOptions | undefined,
): number | null {
  try {
    const parts = numberFormat(locale, format).formatToParts(Number(value.toPrecision(15)));
    // Spread, it is counted in characters: some digits are two units of a string.
    return [...(parts.find(({ type }) => type === 'fraction')?.value ?? '')].length;
  } catch {
    return null;
  }
}

/** The one of two numbers that is written with more decimals. */
export function longerOf(
  [one, other]: readonly [number, number],
  locale: string,
  format: Intl.NumberFormatOptions | undefined,
): number {
  const [decimals, others] = [one, other].map((end) => writtenDecimals(end, locale, format) ?? 0);
  return others! > decimals! ? other : one;
}

/**
 * The format for the numbers between two: always with as many decimals as the one of the two that has
 * more. With one less for a moment, as in 48%, the sign and the suffix would move to the left and
 * back. Significant digits and other notations (999, 1.2K) have another number of decimals at each
 * size, and stay as they are. So does an increment, which is one of the last decimal: 50 cents would
 * be 50 dollars without decimals.
 */
function formatBetween(
  ends: readonly [number, number],
  locale: string,
  format: Intl.NumberFormatOptions | undefined,
): Intl.NumberFormatOptions | undefined {
  const { notation, minimumSignificantDigits, maximumSignificantDigits, roundingIncrement } =
    format ?? {};
  if (notation && notation !== 'standard') return format;
  if (minimumSignificantDigits ?? maximumSignificantDigits) return format;
  if (roundingIncrement && roundingIncrement !== 1) return format;
  const decimals = writtenDecimals(longerOf(ends, locale, format), locale, format);
  if (decimals === null) return format;
  return {
    ...format,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    trailingZeroDisplay: 'auto',
  };
}

/** A number on the way from one to another. */
export interface CountedNumber {
  /** Not rounded: when it changes at every frame, steps too small to be seen add up. */
  number: number;
  /** How many decimals it is rounded to. */
  decimals: number;
  /** What it goes between, or where it stays. */
  ends: readonly [number, number];
}

/** It as it is seen. Two decimals of a percent are its whole numbers: 100% to 200% have none else. */
export function roundedNumber(
  { number, decimals }: CountedNumber,
  format: Intl.NumberFormatOptions | undefined,
): number {
  return Number(number.toFixed(format?.style === 'percent' ? Math.max(decimals, 2) : decimals));
}

/**
 * It as it is written. One that is rounded to zero from below is zero: "-0" would be seen for a moment
 * between two numbers that both read well.
 */
export function formatCountedNumber(
  counted: CountedNumber,
  locale: string,
  format: Intl.NumberFormatOptions | undefined,
): string {
  const options = formatBetween(counted.ends, locale, format);
  const text = formatStatNumber(roundedNumber(counted, format), locale, options);
  return text === formatStatNumber(-0, locale, options)
    ? formatStatNumber(0, locale, options)
    : text;
}

export function formatDelta(
  delta: number,
  locale: string,
  deltaFormat: StatDeltaFormat | undefined,
  goodDirection: 'up' | 'down' | 'none',
): StatDelta {
  const magnitude = Math.abs(delta);
  let amount: string;
  // A change that is written as zero is no change: no sign, no arrow, neutral.
  let none = delta === 0;
  if (typeof deltaFormat === 'function') {
    try {
      amount = deltaFormat(magnitude, locale);
    } catch {
      devWarn('<Stat> deltaFormat threw; the change is written with no options.');
      amount = numberFormat(locale).format(magnitude);
    }
  } else {
    const refused =
      '<Stat> deltaFormat is not a set of options Intl.NumberFormat takes; the change is written with none.';
    // The library writes the sign, so Intl is not left to write a second one.
    const options = { ...(deltaFormat ?? DEFAULT_DELTA_FORMAT), signDisplay: 'never' } as const;
    amount = write(magnitude, locale, options, refused);
    none = none || amount === write(0, locale, options, refused);
  }
  const up = !none && delta > 0;
  const down = !none && delta < 0;
  const trend: StatTrend =
    none || goodDirection === 'none' ? 'neutral' : up === (goodDirection === 'up') ? 'good' : 'bad';
  return {
    sign: up ? '+' : down ? '\u2212' : '',
    amount,
    trend,
    arrow: up ? 'up' : down ? 'down' : null,
  };
}

const round = (n: number): string => String(Math.round(n * 100) / 100);

/** The `points` of the sparkline in a 100 x 32 box, or null when fewer than two numbers can be drawn. */
export function trendPoints(trend: readonly number[]): string | null {
  const values = trend.filter((v) => Number.isFinite(v));
  if (values.length !== trend.length) {
    devWarn('<Stat> trend holds a value that is not a finite number; it is left out.');
  }
  if (values.length < 2) {
    devWarn('<Stat> trend needs at least two numbers; no line is drawn.');
    return null;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const last = values.length - 1;
  return values
    .map((v, i) => {
      const y = max === min ? 16 : 29 - ((v - min) / (max - min)) * 26;
      return `${round((i * 100) / last)},${round(y)}`;
    })
    .join(' ');
}
