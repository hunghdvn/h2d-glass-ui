import type { HTMLAttributes, ReactNode } from 'react';
import { describe, expectTypeOf, it, test } from 'vitest';
import { Timeline as TimelineFromRoot, TimelineItem as TimelineItemFromRoot } from '../../index';
import type {
  TimelineItemProps as RootTimelineItemProps,
  TimelineLabels as RootTimelineLabels,
  TimelineProps as RootTimelineProps,
  TimelineTone as RootTimelineTone,
  TimelineVariant as RootTimelineVariant,
} from '../../index';
import { Timeline, TimelineItem } from './Timeline';
import type {
  TimelineItemProps,
  TimelineLabels,
  TimelineProps,
  TimelineTone,
  TimelineVariant,
} from './Timeline';

describe('Timeline types', () => {
  it('types the props of the timeline', () => {
    expectTypeOf<TimelineProps>().toBeObject();
    expectTypeOf<TimelineVariant>().toEqualTypeOf<'rail' | 'gutter' | 'cards'>();
    expectTypeOf<TimelineProps['variant']>().toEqualTypeOf<TimelineVariant | undefined>();
    expectTypeOf<TimelineProps['groupBy']>().toEqualTypeOf<'none' | 'day' | 'month' | undefined>();
    expectTypeOf<TimelineProps['timeFormat']>().toEqualTypeOf<
      'time' | 'date' | 'datetime' | 'relative' | undefined
    >();
    expectTypeOf<TimelineProps['size']>().toEqualTypeOf<'sm' | 'md' | undefined>();
    expectTypeOf<TimelineProps['locale']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TimelineProps['timeZone']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TimelineProps['now']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TimelineProps['labels']>().toEqualTypeOf<Partial<TimelineLabels> | undefined>();
    expectTypeOf<TimelineProps['children']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<TimelineProps>().toExtend<Omit<HTMLAttributes<HTMLOListElement>, 'children'>>();
  });

  it('types the props of the item', () => {
    expectTypeOf<TimelineItemProps>().toBeObject();
    expectTypeOf<TimelineItemProps['title']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<TimelineItemProps['time']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TimelineItemProps['tone']>().toEqualTypeOf<TimelineTone | undefined>();
    expectTypeOf<TimelineTone>().toEqualTypeOf<
      'neutral' | 'accent' | 'success' | 'warning' | 'danger'
    >();
    expectTypeOf<TimelineItemProps['upcoming']>().toEqualTypeOf<boolean | undefined>();
  });

  it('refuses a variant, a grouping, a format, a size and a tone it does not have', () => {
    // @ts-expect-error variant is rail, gutter or cards
    const variant: TimelineProps = { variant: 'list', children: null };
    // @ts-expect-error groupBy is none, day or month
    const groupBy: TimelineProps = { groupBy: 'week', children: null };
    // @ts-expect-error timeFormat is time, date, datetime or relative
    const format: TimelineProps = { timeFormat: 'iso', children: null };
    // @ts-expect-error size is sm or md
    const size: TimelineProps = { size: 'lg', children: null };
    // @ts-expect-error tone is neutral, accent, success, warning or danger
    const tone: TimelineItemProps = { title: 'x', tone: 'info' };
    // @ts-expect-error children are required
    const children: TimelineProps = {};
    // @ts-expect-error title is required
    const title: TimelineItemProps = {};
    void [variant, groupBy, format, size, tone, children, title];
  });

  it('is a forwardRef component and a marker part', () => {
    expectTypeOf(Timeline).toBeObject();
    expectTypeOf(TimelineItem).toBeFunction();
  });
});

test('the package root exports the components and their types', () => {
  expectTypeOf(Timeline).toEqualTypeOf(TimelineFromRoot);
  expectTypeOf(TimelineItem).toEqualTypeOf(TimelineItemFromRoot);
  expectTypeOf<RootTimelineProps>().toEqualTypeOf<TimelineProps>();
  expectTypeOf<RootTimelineItemProps>().toEqualTypeOf<TimelineItemProps>();
  expectTypeOf<RootTimelineLabels>().toEqualTypeOf<TimelineLabels>();
  expectTypeOf<RootTimelineTone>().toEqualTypeOf<TimelineTone>();
  expectTypeOf<RootTimelineVariant>().toEqualTypeOf<TimelineVariant>();
});
