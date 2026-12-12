import { describe, expect, it } from 'vitest';
import { dayOf, readTime } from './timeline-time';
import { groupItems } from './timeline-groups';

type T = { id: string; day: string | null; upcoming?: boolean };
const t = (id: string, day: string | null, upcoming = false): T => ({ id, day, upcoming });
const group = (items: readonly T[], groupBy: 'day' | 'month' = 'day') => {
  const { before, groups } = groupItems(items, {
    groupBy,
    isUpcoming: (i) => i.upcoming === true,
    dayOf: (i) => i.day,
  });
  return {
    before: before.map((i) => i.id),
    groups: groups.map((g) => [g.key, g.items.map((i) => i.id)]),
  };
};
const NEWEST = [
  t('u', '2026-11-16', true),
  t('a', '2026-11-14'),
  t('b', '2026-11-14'),
  t('c', '2026-11-13'),
  t('d', '2026-11-13'),
  t('e', '2026-11-05'),
];

describe('groupItems', () => {
  it('puts the upcoming group first by month too', () => {
    expect(
      group([t('u', '2026-11-16', true), t('a', '2026-11-14'), t('b', '2026-10-31')], 'month')
        .groups,
    ).toEqual([
      ['upcoming', ['u']],
      ['2026-11', ['a']],
      ['2026-10', ['b']],
    ]);
  });

  it('groups by day newest first, the upcoming group first (spec phase 8 §3.4)', () => {
    expect(group(NEWEST)).toEqual({
      before: [],
      groups: [
        ['upcoming', ['u']],
        ['2026-11-14', ['a', 'b']],
        ['2026-11-13', ['c', 'd']],
        ['2026-11-05', ['e']],
      ],
    });
  });

  it('groups oldest first, the upcoming group last', () => {
    expect(group([...NEWEST].reverse())).toEqual({
      before: [],
      groups: [
        ['2026-11-05', ['e']],
        ['2026-11-13', ['d', 'c']],
        ['2026-11-14', ['b', 'a']],
        ['upcoming', ['u']],
      ],
    });
  });

  it('puts an item with no time in the open group, or before the first group', () => {
    expect(
      group([t('n1', null), t('a', '2026-11-14'), t('n2', null), t('b', '2026-11-13')]),
    ).toEqual({
      before: ['n1'],
      groups: [
        ['2026-11-14', ['a', 'n2']],
        ['2026-11-13', ['b']],
      ],
    });
  });

  it('opens a new group for a key that is not next to its twin, and joins equal neighbours', () => {
    expect(
      group([
        t('a', '2026-11-14'),
        t('b', '2026-11-13'),
        t('c', '2026-11-14'),
        t('d', '2026-11-14'),
      ]).groups,
    ).toEqual([
      ['2026-11-14', ['a']],
      ['2026-11-13', ['b']],
      ['2026-11-14', ['c', 'd']],
    ]);
  });

  it('splits two upcoming runs apart by a past item, and keys a dateless upcoming item', () => {
    expect(
      group([t('u1', '2026-11-16', true), t('a', '2026-11-14'), t('u2', '2026-11-17', true)])
        .groups,
    ).toEqual([
      ['upcoming', ['u1']],
      ['2026-11-14', ['a']],
      ['upcoming', ['u2']],
    ]);
    expect(group([t('u', null, true)]).groups).toEqual([['upcoming', ['u']]]);
  });

  it('groups by month', () => {
    expect(
      group([t('a', '2026-11-14'), t('b', '2026-11-02'), t('c', '2026-10-31')], 'month').groups,
    ).toEqual([
      ['2026-11', ['a', 'b']],
      ['2026-10', ['c']],
    ]);
  });

  it.each([
    [
      'Asia/Ho_Chi_Minh',
      ['2026-11-13T16:59:59Z', '2026-11-13T17:00:00Z'],
      [
        ['2026-11-13', [0]],
        ['2026-11-14', [1]],
      ],
    ],
    [
      'America/New_York',
      [
        '2026-11-01T03:59:59Z',
        '2026-11-01T04:00:00Z',
        '2026-11-02T04:59:59Z',
        '2026-11-02T05:00:00Z',
      ],
      [
        ['2026-10-31', [0]],
        ['2026-11-01', [1, 2]],
        ['2026-11-02', [3]],
      ],
    ],
  ] as const)('cuts the days at midnight of %s', (zone, texts, expected) => {
    const items = texts.map((text, id) => ({ id, text }));
    const { groups } = groupItems(items, {
      groupBy: 'day',
      isUpcoming: () => false,
      dayOf: (i) => dayOf(readTime(i.text)!, zone),
    });
    expect(groups.map((g) => [g.key, g.items.map((i) => i.id)])).toEqual(expected);
  });
});
