import { describe, expect, it } from 'vitest';
import {
  EXAMPLE_TODAY,
  INITIAL_DEALS,
  dayMonth,
  daysBetween,
  matchesFilter,
  moneyFull,
  moneyShort,
  placeDeal,
  placeOf,
} from './deals';
import type { Deal, StageId } from './deals';

const dealOf = (id: string) => INITIAL_DEALS.find((deal) => deal.id === id)!;
const idsIn = (deals: readonly Deal[], stage: StageId) =>
  deals.filter((deal) => deal.stage === stage).map((deal) => deal.id);

describe('the deals of the pipeline', () => {
  it('writes the amounts as the cards and the column totals do', () => {
    expect(moneyFull(1_200_000_000)).toBe('1.200.000.000 ₫');
    expect(moneyShort(785_000_000)).toBe('785 tr ₫');
    expect(moneyShort(630_000_000)).toBe('630 tr ₫');
    expect(moneyShort(4_580_000_000)).toBe('4,58 tỷ ₫');
    expect(moneyShort(1_200_000_000)).toBe('1,20 tỷ ₫');
    expect(moneyShort(999_600_000)).toBe('1,00 tỷ ₫');
    expect(moneyShort(0)).toBe('0 ₫');
    expect(dayMonth('2026-11-20')).toBe('20/11');
    expect(daysBetween('2026-11-10', EXAMPLE_TODAY)).toBe(4);
  });

  it('filters by the name without accents and by the owner', () => {
    expect(matchesFilter(dealOf('n1'), { query: 'gia han', owner: 'all' })).toBe(true);
    expect(matchesFilter(dealOf('n1'), { query: 'GIA HẠN', owner: 'all' })).toBe(true);
    expect(matchesFilter(dealOf('p3'), { query: 'dao tao', owner: 'all' })).toBe(true);
    expect(matchesFilter(dealOf('n1'), { query: '', owner: 'PH' })).toBe(false);
    expect(INITIAL_DEALS.every((deal) => matchesFilter(deal, { query: '', owner: 'all' }))).toBe(
      true,
    );
  });

  it('finds the neighbours of a deal in its stage', () => {
    expect(placeOf(INITIAL_DEALS, 'n3')).toEqual({
      stage: 'negotiation',
      after: 'n2',
      before: 'n4',
    });
    expect(placeOf(INITIAL_DEALS, 'p1')).toEqual({ stage: 'prospect', after: null, before: 'p2' });
    expect(placeOf(INITIAL_DEALS, 'zz')).toBeNull();
  });

  it('inserts by the keys, as a filtered board asks', () => {
    const between = placeDeal(INITIAL_DEALS, 'p1', {
      stage: 'negotiation',
      after: null,
      before: 'n3',
    });
    expect(idsIn(between, 'negotiation')).toEqual(['n1', 'n2', 'p1', 'n3', 'n4']);

    const top = placeDeal(INITIAL_DEALS, 'n2', { stage: 'contact', after: null, before: null });
    expect(idsIn(top, 'contact')).toEqual(['n2', 'c1', 'c2']);

    const end = placeDeal(INITIAL_DEALS, 'n1', { stage: 'won', after: 'w2', before: null });
    expect(idsIn(end, 'won')).toEqual(['w1', 'w2', 'n1']);

    const noContact = INITIAL_DEALS.filter((deal) => deal.stage !== 'contact');
    const alone = placeDeal(noContact, 'p1', { stage: 'contact', after: null, before: null });
    expect(alone.at(-1)).toMatchObject({ id: 'p1', stage: 'contact' });

    const changed = placeDeal(
      INITIAL_DEALS,
      'p1',
      { stage: 'negotiation', after: 'n4', before: null },
      { negotiated: true },
    );
    expect(changed.find((deal) => deal.id === 'p1')).toMatchObject({
      stage: 'negotiation',
      negotiated: true,
    });
    expect(changed).toHaveLength(INITIAL_DEALS.length);
    for (const deal of changed) {
      if (deal.id !== 'p1') expect(deal).toBe(dealOf(deal.id));
    }
  });

  it('puts a deal back where it was', () => {
    const once = placeDeal(INITIAL_DEALS, 'p1', { stage: 'contact', after: 'c1', before: 'c2' });
    const moved = placeDeal(once, 'p1', { stage: 'won', after: 'w2', before: null });
    const back = placeDeal(moved, 'p1', placeOf(INITIAL_DEALS, 'p1')!);
    expect(back.map((deal) => deal.id)).toEqual(INITIAL_DEALS.map((deal) => deal.id));
  });

  it('ignores a neighbour that has left the stage', () => {
    // n3 goes back beside n2 and n4, but n2 has gone to "Tiếp cận" meanwhile: n4 places it.
    const n2InContact = placeDeal(INITIAL_DEALS, 'n2', {
      stage: 'contact',
      after: null,
      before: null,
    });
    const afterGone = placeDeal(n2InContact, 'n3', {
      stage: 'negotiation',
      after: 'n2',
      before: 'n4',
    });
    expect(idsIn(afterGone, 'negotiation')).toEqual(['n1', 'n3', 'n4']);
    expect(idsIn(afterGone, 'contact')).toEqual(['n2', 'c1', 'c2']);

    // The one neighbour, below, has gone to "Chốt thắng": the deal goes to the top of its stage.
    const n2InWon = placeDeal(INITIAL_DEALS, 'n2', { stage: 'won', after: 'w2', before: null });
    const beforeGone = placeDeal(n2InWon, 'n3', {
      stage: 'negotiation',
      after: null,
      before: 'n2',
    });
    expect(idsIn(beforeGone, 'negotiation')).toEqual(['n3', 'n1', 'n4']);
    expect(idsIn(beforeGone, 'won')).toEqual(['w1', 'w2', 'n2']);
  });

  it('puts a deal that was last back at the end, when the deal before it has left', () => {
    // n4 was last in "Đàm phán", after n3; n4 has moved to "Chốt thắng", and n3 to "Tiếp cận".
    const n4InWon = placeDeal(INITIAL_DEALS, 'n4', { stage: 'won', after: 'w2', before: null });
    const n3InContact = placeDeal(n4InWon, 'n3', { stage: 'contact', after: 'c2', before: null });
    const back = placeDeal(n3InContact, 'n4', { stage: 'negotiation', after: 'n3', before: null });
    expect(idsIn(back, 'negotiation')).toEqual(['n1', 'n2', 'n4']);

    // In a stage that has no deal left, it goes to the end of the list.
    const noWon = INITIAL_DEALS.filter((deal) => deal.stage !== 'won');
    const alone = placeDeal(noWon, 'n4', { stage: 'won', after: 'w2', before: null });
    expect(alone.at(-1)).toMatchObject({ id: 'n4', stage: 'won' });
  });
});
