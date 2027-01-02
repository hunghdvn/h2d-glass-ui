import { clsx } from 'clsx';
import { forwardRef } from 'react';
import type {
  AnchorHTMLAttributes,
  HTMLAttributes,
  MouseEvent,
  ReactElement,
  ReactNode,
} from 'react';
import { dataAttr } from '../../internal/data-attr';
import { hasContent } from '../../internal/has-content';
import { ArrowIcon } from '../../internal/icons';
import { devWarn } from '../../internal/warn';
import { withDefaults } from '../../internal/with-defaults';
import { Progress } from '../progress/Progress';
import { Skeleton } from '../skeleton/Skeleton';
import { formatDelta, trendPoints } from './stat-format';
import type { StatDeltaFormat } from './stat-format';
import { StatNumber } from './StatNumber';

/** The words a Stat says; translate them here. */
export interface StatLabels {
  /** The hidden words of a rise, such as "Up 12.5%". Gets the size of the change. */
  increase: (amount: string) => string;
  /** The hidden words of a fall, such as "Down 3". Gets the size of the change. */
  decrease: (amount: string) => string;
  /** When the change is zero. Default "No change". */
  unchanged: string;
  /** When there is no value. Default "—". */
  noValue: string;
}

export interface StatProgress {
  value: number;
  /** Default 100, as Progress. */
  max?: number;
  /** The words on the left ("3 days used"); also the name of the bar. */
  label?: ReactNode;
  /** The words on the right and the `aria-valuetext` ("75% left"). Default a percent of the `locale`. */
  valueText?: string;
}

/** What the library puts on the `<a>` of a linked Stat, for `renderLink` to pass on. */
export type StatLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  className: string;
  children: ReactNode;
};

export type StatProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onSelect'> & {
  /** The name of the number, and the link or button that a pressable Stat stretches over the card. */
  label: ReactNode;
  /**
   * A number is written with `Intl.NumberFormat(locale, format)`, and counts to the new one when it
   * changes; with another unit or format, also a unit in the `suffix`, the new one is there at once. A
   * string or a node is shown as it is.
   */
  value: ReactNode;
  format?: Intl.NumberFormatOptions;
  /** The language of the numbers. Default `'en-US'`. */
  locale?: string;
  /** Small text after the number ("/ 12 days"). */
  suffix?: ReactNode;
  /** The change, a number: `0.125` is "+12.5%" by default. Not shown while `loading`. */
  delta?: number;
  /**
   * Writes the size of the change: `Intl` options, or a function. The sign is written by the library,
   * so `signDisplay` is ignored. With options, a change that is written as zero (`0.0004` as a percent)
   * is no change: no sign, no arrow, neutral. A function keeps the raw sign, because what it writes
   * cannot be checked.
   */
  deltaFormat?: StatDeltaFormat;
  /** Which way is good news. `'none'` makes every change neutral. Default `'up'`. */
  goodDirection?: 'up' | 'down' | 'none';
  /** "vs. October". */
  comparison?: ReactNode;
  icon?: ReactNode;
  /** The numbers of the line beside the value. Not shown while `loading`. */
  trend?: readonly number[];
  progress?: StatProgress;
  loading?: boolean;
  /** Makes the label a link. Needs a `label`. */
  href?: string;
  /** Renders the link, for a router's `Link`. Pass every prop on. Ignored, with a warning, without `href`. */
  renderLink?: (props: StatLinkProps) => ReactElement;
  /** Makes the label a button. Ignored when there is an `href`. Needs a `label`. */
  onSelect?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Whether the card is a block of glass. Default `true`. */
  surface?: boolean;
  size?: 'sm' | 'md';
  /** Default English words; any of them can be replaced. */
  labels?: Partial<StatLabels>;
};

const DEFAULT_LABELS: StatLabels = {
  increase: (amount) => `Up ${amount}`,
  decrease: (amount) => `Down ${amount}`,
  unchanged: 'No change',
  noValue: '\u2014',
};

/**
 * A card with one number that matters: its name, the change since before, a line of how it got here
 * and a bar of how far it is. No hook, so a Server Component writes it; the number, which counts when
 * it changes, and the bar are client components that get only plain props.
 */
export const Stat = forwardRef<HTMLDivElement, StatProps>(function Stat(
  {
    label,
    value,
    format,
    locale = 'en-US',
    suffix,
    delta,
    deltaFormat,
    goodDirection: goodDirectionProp = 'up',
    comparison,
    icon,
    trend,
    progress,
    loading = false,
    href,
    renderLink,
    onSelect,
    surface = true,
    size: sizeProp = 'md',
    labels,
    className,
    ...props
  },
  ref,
) {
  const words = withDefaults(DEFAULT_LABELS, labels);

  const size = sizeProp === 'sm' || sizeProp === 'md' ? sizeProp : 'md';
  if (size !== sizeProp) devWarn("<Stat> size is 'sm' or 'md'; 'md' is used.");
  const goodDirection =
    goodDirectionProp === 'up' || goodDirectionProp === 'down' || goodDirectionProp === 'none'
      ? goodDirectionProp
      : 'up';
  if (goodDirection !== goodDirectionProp) {
    devWarn("<Stat> goodDirection is 'up', 'down' or 'none'; 'up' is used.");
  }

  const hasLabel = hasContent(label);
  const pressable = href !== undefined || onSelect !== undefined;
  if (href !== undefined && onSelect !== undefined) {
    devWarn('<Stat> has both href and onSelect; the href wins and onSelect is ignored.');
  }
  if ((pressable || renderLink) && !hasLabel) {
    devWarn(
      '<Stat> href, onSelect and renderLink need a label: the link or button is the label, stretched over the card. Without one the card is not pressable.',
    );
  }
  if (renderLink && href === undefined) devWarn('<Stat> renderLink has no effect without href.');
  const interactive = pressable && hasLabel;

  // While loading, the change, the line and the bar are not looked at, so they warn about nothing.
  let change: ReturnType<typeof formatDelta> | null = null;
  let points: string | null = null;
  let bar: StatProgress | null = null;
  if (!loading) {
    if (delta !== undefined) {
      if (typeof delta === 'number' && Number.isFinite(delta)) {
        change = formatDelta(delta, locale, deltaFormat, goodDirection);
      } else {
        devWarn('<Stat> delta is not a finite number; no change is shown.');
      }
    }
    if (trend !== undefined) points = trendPoints(trend);
    if (progress !== undefined) {
      if (Number.isFinite(progress.value)) bar = progress;
      else devWarn('<Stat> progress.value is not a finite number; no bar is drawn.');
    }
  }

  let labelElement: ReactNode = null;
  if (hasLabel) {
    const labelClass = 'flg-stat-label';
    if (!interactive) {
      labelElement = <span className={labelClass}>{label}</span>;
    } else if (href === undefined) {
      labelElement = (
        <button type="button" className={labelClass} onClick={onSelect}>
          {label}
        </button>
      );
    } else {
      const linkProps: StatLinkProps = { href, className: labelClass, children: label };
      // The content is in `children`, which the linter cannot see through the object.
      // eslint-disable-next-line jsx-a11y/anchor-has-content
      labelElement = renderLink ? renderLink(linkProps) : <a {...linkProps} />;
    }
  }

  const barElement =
    bar === null ? null : (
      <Progress
        variant="thin"
        size="md"
        showValue
        value={bar.value}
        max={bar.max}
        label={bar.label}
        locale={locale}
        valueText={bar.valueText}
        aria-label={
          hasContent(bar.label)
            ? undefined
            : typeof label === 'string'
              ? label
              : typeof label === 'number'
                ? String(label)
                : undefined
        }
      />
    );
  const comparisonElement = hasContent(comparison) ? (
    <span className="flg-stat-comparison">{comparison}</span>
  ) : null;
  // A bar beside the chip would crowd it, so it gets a row of its own after the foot.
  const barInFoot = change === null;
  const showFoot = change !== null || comparisonElement !== null || (barInFoot && bar !== null);

  return (
    <div
      ref={ref}
      className={clsx('flg-stat', surface && 'flg-surface', className)}
      data-size={size}
      data-trend={change?.trend}
      data-interactive={dataAttr(interactive)}
      data-surface={surface ? undefined : 'false'}
      aria-busy={loading ? true : undefined}
      {...props}
    >
      <div className="flg-stat-head">
        {hasContent(icon) ? (
          <span className="flg-stat-icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {labelElement}
      </div>
      <div className="flg-stat-mid">
        {loading ? (
          <Skeleton shape="rect" width="58%" height={32} />
        ) : (
          <StatNumber
            value={value}
            format={format}
            locale={locale}
            noValue={words.noValue}
            suffix={suffix}
          />
        )}
        {points === null ? null : (
          <svg
            className="flg-stat-trend"
            viewBox="0 0 100 32"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <polyline points={points} />
          </svg>
        )}
      </div>
      {loading ? (
        <div className="flg-stat-foot">
          <Skeleton shape="text" width="72%" />
        </div>
      ) : showFoot ? (
        <div className="flg-stat-foot">
          {change === null ? null : (
            <span className="flg-stat-delta" data-trend={change.trend}>
              {change.arrow === null ? null : (
                <ArrowIcon direction={change.arrow} aria-hidden="true" />
              )}
              <span aria-hidden="true">
                {change.sign}
                {change.amount}
              </span>
              <span className="flg-visually-hidden">
                {change.arrow === 'up'
                  ? words.increase(change.amount)
                  : change.arrow === 'down'
                    ? words.decrease(change.amount)
                    : words.unchanged}
              </span>
            </span>
          )}
          {comparisonElement}
          {barInFoot ? barElement : null}
        </div>
      ) : null}
      {barInFoot ? null : barElement}
    </div>
  );
});
