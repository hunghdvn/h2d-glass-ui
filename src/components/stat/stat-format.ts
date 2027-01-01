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
 * A number on the way from one to another. One that is rounded to zero from below is zero: "-0" would
 * be seen for a moment between two numbers that both read well.
 */
export function formatCountedNumber(
  value: number,
  locale: string,
  format: Intl.NumberFormatOptions | undefined,
): string {
  const text = formatStatNumber(value, locale, format);
  return text === formatStatNumber(-0, locale, format) ? formatStatNumber(0, locale, format) : text;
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
