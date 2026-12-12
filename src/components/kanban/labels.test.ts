import { describe, expect, it } from 'vitest';
import { countWords, defaultKanbanLabels } from './labels';

describe('defaultKanbanLabels', () => {
  it('says every default in English, word for word (spec §6.3)', () => {
    const l = defaultKanbanLabels;
    expect([l.cardCount(4, '4'), l.cardCount(1, '1'), l.cardCount(0, '0')]).toEqual([
      '4 cards',
      '1 card',
      '0 cards',
    ]);
    expect([l.limit('3'), l.overLimit('3'), l.loading, l.emptyColumn]).toEqual([
      'limit 3',
      'over the limit of 3',
      'Loading',
      'No cards',
    ]);
    expect(l.collapseColumn('Đàm phán')).toBe('Collapse Đàm phán');
    expect(l.collapsedColumn('Chốt thua', '5 cards')).toBe('Chốt thua, 5 cards');
    expect(l.locked).toBe('Locked');
    expect(Object.keys(l).sort()).toEqual([
      'cardCount',
      'collapseColumn',
      'collapsedColumn',
      'emptyColumn',
      'limit',
      'loading',
      'locked',
      'overLimit',
    ]);
  });
});

describe('countWords', () => {
  it('writes a count and its limit through the number format of the locale', () => {
    const d = defaultKanbanLabels;
    expect(countWords(d, 'en-US', 1200, undefined)).toEqual({
      visible: '1,200',
      hidden: '1,200 cards',
      over: false,
    });
    expect(countWords(d, 'vi-VN', 1200, 1000)).toEqual({
      visible: '1.200 / 1.000',
      hidden: '1.200 cards, over the limit of 1.000',
      over: true,
    });
    expect(countWords(d, 'en-US', 2, 3)).toEqual({
      visible: '2 / 3',
      hidden: '2 cards, limit 3',
      over: false,
    });
    expect(countWords(d, 'en-US', 3, 3).over).toBe(false);
    // Review Focus 3.
    expect(countWords(d, 'en-US', 0, 0)).toEqual({
      visible: '0 / 0',
      hidden: '0 cards, limit 0',
      over: false,
    });
    expect(countWords(d, 'en-US', 1, 0)).toEqual({
      visible: '1 / 0',
      hidden: '1 card, over the limit of 0',
      over: true,
    });
  });
});
