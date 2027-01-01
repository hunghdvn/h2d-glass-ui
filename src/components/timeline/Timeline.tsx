'use client';

import { clsx } from 'clsx';
import { forwardRef, useId, useMemo, useRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { childKeys } from '../../internal/child-keys';
import { collectChildren, markPart } from '../../internal/collect-children';
import { dataAttr } from '../../internal/data-attr';
import { checkedInstant } from '../../internal/date-props';
import { formatDate } from '../../internal/date';
import { hasContent } from '../../internal/has-content';
import { ListMotion } from '../../internal/list-motion';
import type { SlideOptions } from '../../internal/list-motion';
import { mergeRefs } from '../../internal/merge-refs';
import { useNow } from '../../internal/use-now';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { useMachineTimeZone } from '../../internal/use-time-zone';
import { devWarn } from '../../internal/warn';
import { withDefaults } from '../../internal/with-defaults';
import {
  dayInZone,
  isTimeZone,
  parseInstant,
  wallClockAtOffset,
  writtenOffset,
} from '../../internal/zone';
import { groupItems } from './timeline-groups';
import {
  dayLabel,
  dayOf,
  defaultTimeFormat,
  readTime,
  timeTitle,
  timeWords,
} from './timeline-time';
import type { TimelineTime, TimelineTimeFormat, TimeWords } from './timeline-time';

export type TimelineVariant = 'rail' | 'gutter' | 'cards';
export type TimelineTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

/** The words a Timeline says; translate them here. */
export interface TimelineLabels {
  /** The label of a day group, once the day of "now" is known. */
  today: string;
  yesterday: string;
  tomorrow: string;
  /** The label of the group of upcoming items. */
  upcoming: string;
  /** Said to a screen reader before the title of an upcoming item. */
  upcomingItem: string;
  /** Between the date and the time: `' · '`. */
  dateTimeSeparator: string;
}

export type TimelineProps = Omit<HTMLAttributes<HTMLOListElement>, 'children'> & {
  variant?: TimelineVariant;
  groupBy?: 'none' | 'day' | 'month';
  timeFormat?: 'time' | 'date' | 'datetime' | 'relative';
  /** Default `'en-US'`. */
  locale?: string;
  /** An IANA zone; without it the zone of the machine, read after mounting. */
  timeZone?: string;
  /** "Now" as an ISO 8601 date-time with an offset; without it the clock, read after mounting. */
  now?: string;
  size?: 'sm' | 'md';
  labels?: Partial<TimelineLabels>;
  /** `TimelineItem` elements, written in the component that renders the Timeline. */
  children: ReactNode;
};

export type TimelineItemProps = {
  title: ReactNode;
  /** A date `YYYY-MM-DD` or an ISO 8601 date-time with an offset. */
  time?: string;
  /** The icon or Avatar of the mark; a dot by default. */
  icon?: ReactNode;
  tone?: TimelineTone;
  /** The line under the title: who did it, "via Email". */
  meta?: ReactNode;
  /** The content: a note, the text of an email, files. */
  children?: ReactNode;
  /** Room for a "…" button. */
  end?: ReactNode;
  /** Scheduled, not happened yet. */
  upcoming?: boolean;
  /** On the `<li>` of the item. */
  className?: string;
  style?: CSSProperties;
};

const DEFAULT_LABELS: TimelineLabels = {
  today: 'Today',
  yesterday: 'Yesterday',
  tomorrow: 'Tomorrow',
  upcoming: 'Upcoming',
  upcomingItem: 'Upcoming:',
  dateTimeSeparator: ' · ',
};

const VARIANTS: readonly string[] = ['rail', 'gutter', 'cards'];
const GROUPS: readonly string[] = ['none', 'day', 'month'];
const FORMATS: readonly string[] = ['time', 'date', 'datetime', 'relative'];
const TONES: readonly string[] = ['neutral', 'accent', 'success', 'warning', 'danger'];
// A month label writes Latin digits, as every other string of the Timeline does.
const MONTH_OPTIONS: Intl.DateTimeFormatOptions = {
  month: 'long',
  year: 'numeric',
  numberingSystem: 'latn',
};

interface Entry {
  key: string;
  props: TimelineItemProps;
  time: TimelineTime | null;
  tone: TimelineTone;
  upcoming: boolean;
}

/**
 * What slides when the items change: each item, and the label of each group, from the top down. Found
 * from the list inwards, child by child: the body of an item can hold another Timeline. A group is its
 * label and the list of its items; the menu that an item was deleted from may still fade on either
 * side of that list (leaving.ts).
 */
function rowsOf(list: HTMLElement): HTMLElement[] {
  const rows = [...list.children].flatMap((child) => {
    if (!child.matches('.flg-timeline-group')) return child;
    const items = child.querySelector(':scope > .flg-timeline-items')!;
    return [child.firstElementChild!, ...items.children];
  });
  return rows as HTMLElement[];
}

const SLIDES: SlideOptions = {
  /**
   * The label of a group keeps to the items under it. Only the first one has no room over its words
   * (timeline.css), so they would jump by that much when another group comes before it, or goes.
   */
  starts: (was, now) => {
    for (const [row, place] of was) {
      const at = now.get(row);
      if (at && !row.matches('.flg-timeline-item')) place.y += place.height - at.height;
    }
  },
};

/**
 * The events of a record, newest first or oldest first, in one of three looks, with the time of each
 * and optional groups by day or month. The items are read from `children` without rendering them, so
 * write them in the component that renders the Timeline.
 */
export const Timeline = forwardRef<HTMLOListElement, TimelineProps>(function Timeline(
  {
    variant: variantProp = 'rail',
    groupBy: groupByProp = 'none',
    timeFormat: timeFormatProp,
    locale = 'en-US',
    timeZone,
    now,
    size: sizeProp = 'md',
    labels,
    className,
    children,
    ...props
  },
  ref,
) {
  const words = withDefaults(DEFAULT_LABELS, labels);
  const idBase = useId();
  const listRef = useRef<HTMLOListElement>(null);
  const mergedRef = useMemo(() => mergeRefs(ref, listRef), [ref]);

  const variant = VARIANTS.includes(variantProp) ? variantProp : 'rail';
  if (variant !== variantProp) {
    devWarn("<Timeline> variant is 'rail', 'gutter' or 'cards'; 'rail' is used.");
  }
  const groupBy = GROUPS.includes(groupByProp) ? groupByProp : 'none';
  if (groupBy !== groupByProp) {
    devWarn("<Timeline> groupBy is 'none', 'day' or 'month'; 'none' is used.");
  }
  const size = sizeProp === 'sm' || sizeProp === 'md' ? sizeProp : 'md';
  if (size !== sizeProp) devWarn("<Timeline> size is 'sm' or 'md'; 'md' is used.");
  let format: TimelineTimeFormat = defaultTimeFormat(groupBy);
  if (timeFormatProp !== undefined) {
    if (FORMATS.includes(timeFormatProp)) format = timeFormatProp;
    else {
      devWarn(
        "<Timeline> timeFormat is 'time', 'date', 'datetime' or 'relative'; the default of groupBy is used.",
      );
    }
  }

  // The zone of the machine is asked for only when no zone of ours stands in for it.
  const ownZone = timeZone !== undefined && isTimeZone(timeZone);
  if (timeZone !== undefined && !ownZone) {
    devWarn('<Timeline> timeZone is not a time zone Intl knows; the zone of the device is used.');
  }
  const machine = useMachineTimeZone(!ownZone);
  const zone = ownZone ? timeZone : machine;

  const nowText = checkedInstant('Timeline', 'now', now);

  const entries: Entry[] = [];
  const collected = collectChildren(children, {
    parts: ['timeline-item'],
    onUnknown: () =>
      devWarn(
        '<Timeline> has a child that is not a <TimelineItem>; it is left out. Map your data to TimelineItem elements: a component of your own that renders one is not read.',
      ),
  });
  const keys = childKeys(collected.map((part) => part.key));
  collected.forEach((part, index) => {
    const itemProps = part.props as unknown as TimelineItemProps;
    const time = readTime(itemProps.time);
    if (time === null && itemProps.time !== undefined && itemProps.time !== null) {
      devWarn(
        '<TimelineItem> time is not a date written YYYY-MM-DD nor an ISO 8601 date-time with an offset (Z or +hh:mm); the item has no time.',
      );
    }
    let tone: TimelineTone = 'neutral';
    if (itemProps.tone !== undefined) {
      if (TONES.includes(itemProps.tone)) tone = itemProps.tone;
      else {
        devWarn(
          "<TimelineItem> tone is 'neutral', 'accent', 'success', 'warning' or 'danger'; 'neutral' is used.",
        );
      }
    }
    entries.push({
      key: keys[index]!,
      props: itemProps,
      time,
      tone,
      upcoming: itemProps.upcoming === true,
    });
  });

  // The clock ticks while a day label could go stale, or a distance could grow (spec phase 8 §3.4;
  // Plan C decision 5: a page open across midnight must not keep calling yesterday "Today").
  const tick =
    nowText === undefined &&
    (groupBy === 'day' ||
      (format === 'relative' &&
        entries.some((entry) => !entry.upcoming && entry.time?.kind === 'instant')));
  const clock = useNow({
    given: nowText === undefined ? undefined : parseInstant(nowText)!,
    tick,
  });
  let today: string | undefined;
  if (clock !== undefined) {
    if (zone !== undefined) today = dayInZone(clock, zone) ?? undefined;
    else if (nowText !== undefined) {
      today = wallClockAtOffset(clock, writtenOffset(nowText)!)?.date;
    }
  }

  const hasEnd = entries.some((entry) => hasContent(entry.props.end));
  // Whether a time can be a full date, which a narrow `gutter` gives a wider column (spec phase 8
  // §4.3): always under 'date' and 'datetime', and under 'relative' too, which writes dates until
  // the clock is read and for a date-only item, so the column does not move after hydration. Under
  // 'time', a date-only item writes its date outside day groups; an upcoming one writes a weekday.
  const dates =
    format !== 'time' ||
    (groupBy !== 'day' && entries.some((entry) => !entry.upcoming && entry.time?.kind === 'date'));
  const keyed = (items: Entry[]) => items.map((entry) => renderItem(entry));

  function renderItem(entry: Entry): ReactNode {
    const { props: item, time, tone, upcoming } = entry;
    const text: TimeWords | null =
      time === null
        ? null
        : timeWords(time, {
            format,
            groupBy,
            upcoming,
            zone,
            now: clock,
            today,
            locale,
            separator: words.dateTimeSeparator,
          });
    // A time with no words (a date under `'time'` in day groups) draws no <time>: the group says it.
    const spoken = time !== null && text !== null && text.text !== '' ? text : null;
    const timeProps =
      spoken === null || time === null
        ? null
        : { dateTime: item.time, title: timeTitle(time, zone, locale) || undefined };
    const twoLines = spoken !== null && spoken.clock !== null && spoken.day !== null;
    const timeBody: ReactNode =
      variant === 'gutter' && twoLines && spoken ? (
        <>
          <span>{spoken.clock}</span>
          <span className="flg-visually-hidden">{words.dateTimeSeparator}</span>
          <span className="flg-timeline-day">{spoken.day}</span>
        </>
      ) : (
        spoken?.text
      );
    const hasMeta = hasContent(item.meta);

    let meta: ReactNode = null;
    if (variant === 'rail' && timeProps !== null) {
      meta = (
        <div className="flg-timeline-meta" data-time-only={dataAttr(!hasMeta)}>
          <span className="flg-timeline-meta-time">
            <time {...timeProps}>{timeBody}</time>
            {hasMeta ? words.dateTimeSeparator : null}
          </span>
          {hasMeta ? item.meta : null}
        </div>
      );
    } else if (hasMeta) {
      meta = <div className="flg-timeline-meta">{item.meta}</div>;
    }

    return (
      <li
        key={entry.key}
        className={clsx('flg-timeline-item', item.className)}
        style={item.style}
        data-tone={tone}
        data-upcoming={dataAttr(upcoming)}
      >
        {variant === 'gutter' ? (
          <div className="flg-timeline-when">
            {timeProps !== null ? <time {...timeProps}>{timeBody}</time> : null}
          </div>
        ) : null}
        <span className="flg-timeline-mark" aria-hidden="true">
          {item.icon}
        </span>
        <div
          className={clsx(
            'flg-timeline-content',
            variant === 'cards' && 'flg-timeline-card flg-surface',
          )}
        >
          <div className="flg-timeline-head">
            <span className="flg-timeline-title">
              {upcoming ? (
                <span className="flg-visually-hidden">{`${words.upcomingItem} `}</span>
              ) : null}
              {item.title}
            </span>
            {variant !== 'gutter' && timeProps !== null ? (
              <time className="flg-timeline-time" {...timeProps}>
                {timeBody}
              </time>
            ) : null}
            {hasEnd ? <span className="flg-timeline-end">{item.end}</span> : null}
          </div>
          {meta}
          {hasContent(item.children) ? (
            <div className="flg-timeline-body">{item.children}</div>
          ) : null}
        </div>
      </li>
    );
  }

  const grouped =
    groupBy === 'none'
      ? null
      : groupItems(entries, {
          groupBy,
          isUpcoming: (entry) => entry.upcoming,
          dayOf: (entry) => (entry.time === null ? null : dayOf(entry.time, zone)),
        });

  // What decides the groups, beside the items. The ref has that of the last commit: `ListMotion` asks
  // for the list before this effect runs.
  const grouping = `${groupBy} ${zone}`;
  const shownGrouping = useRef(grouping);
  useIsoLayoutEffect(() => {
    shownGrouping.current = grouping;
  });

  const list = (
    // Safari drops the list semantics of a list with `list-style: none`, so the role says it again.
    // eslint-disable-next-line jsx-a11y/no-redundant-roles
    <ol
      ref={mergedRef}
      role="list"
      className={clsx('flg-timeline', className)}
      data-variant={variant}
      data-size={size}
      data-dates={dataAttr(dates)}
      data-has-end={dataAttr(hasEnd)}
      {...props}
    >
      {grouped === null ? keyed(entries) : keyed(grouped.before)}
      {grouped?.groups.map((group, index) => {
        const id = `${idBase}-${index}`;
        const label =
          group.key === 'upcoming'
            ? words.upcoming
            : groupBy === 'month'
              ? formatDate(`${group.key}-01`, locale, MONTH_OPTIONS)
              : dayLabel(group.key, today, words, locale);
        const labelProps = { id, className: 'flg-timeline-group-label' };
        return (
          <li
            key={`${group.key}#${grouped.groups.slice(0, index).filter((g) => g.key === group.key).length}`}
            className="flg-timeline-group"
            data-upcoming={dataAttr(group.key === 'upcoming')}
          >
            {variant === 'rail' ? (
              <div {...labelProps}>{label}</div>
            ) : (
              <div className="flg-timeline-group-head">
                <span {...labelProps}>{label}</span>
                {variant === 'gutter' ? (
                  <>
                    <span className="flg-timeline-group-node" aria-hidden="true" />
                    <span className="flg-timeline-group-rule" aria-hidden="true" />
                  </>
                ) : null}
              </div>
            )}
            {/* Safari, as above. */}
            {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
            <ol className="flg-timeline-items" role="list" aria-labelledby={id}>
              {keyed(group.items)}
            </ol>
          </li>
        );
      })}
    </ol>
  );
  // The items slide when the app gives others, and not when they only get other groups: the app groups
  // them by something else, or the zone of the machine is read after mounting. React can do that in one
  // commit with a render of the app, and inline `children` are new in every render.
  return (
    <ListMotion
      when={children}
      list={() => (shownGrouping.current === grouping ? listRef.current : null)}
      rowsOf={rowsOf}
      options={SLIDES}
    >
      {list}
    </ListMotion>
  );
});

/**
 * One event of a Timeline. Read by the Timeline and never rendered on its own, so it takes no `ref`;
 * rendered anywhere else it renders nothing and says why.
 */
export const TimelineItem = markPart(function TimelineItem(props: TimelineItemProps): null {
  void props;
  devWarn(
    '<TimelineItem> rendered outside <Timeline>. Write the items as children of the Timeline: a component of your own that renders a TimelineItem is not read.',
  );
  return null;
}, 'timeline-item');
