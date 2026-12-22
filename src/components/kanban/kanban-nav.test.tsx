import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { markPart } from '../../internal/collect-children';
import { cardAbove, cardBelow, edgeCard, isStop, sideTarget } from './kanban-nav';
import type { NavPoint } from './kanban-nav';
import { readBoard } from './kanban-structure';
import type { KanbanCardProps, KanbanColumnProps } from './types';

const Column = markPart((() => null) as (props: KanbanColumnProps) => null, 'kanban-column');
const Card = markPart((() => null) as (props: KanbanCardProps) => null, 'kanban-card');

type Kind = 'link' | 'plain';

function cards(prefix: string, kinds: Kind[]): ReactNode[] {
  return kinds.map((kind, i) =>
    kind === 'link' ? (
      <Card key={i} value={`${prefix}${i}`} title={`${prefix}${i}`} href="#" />
    ) : (
      <Card key={i} value={`${prefix}${i}`} title={`${prefix}${i}`} />
    ),
  );
}

function board(columns: ReactNode) {
  return readBoard(columns, vi.fn());
}

const centre = (point: NavPoint) => (point.card === null ? 200 : 40 + 100 * point.card);

describe('kanban-nav', () => {
  it('moves up and down among the cards that take the focus, without wrapping', () => {
    const b = board(
      <Column value="a" title="A">
        {cards('a', ['link', 'plain', 'link', 'link'])}
      </Column>,
    );
    expect(cardBelow(b, { column: 0, card: 0 })).toBe(2);
    expect(cardAbove(b, { column: 0, card: 2 })).toBe(0);
    expect(cardAbove(b, { column: 0, card: 0 })).toBeNull();
    expect(cardBelow(b, { column: 0, card: 3 })).toBeNull();
    expect(isStop(b.columns[0]!.cards[1]!)).toBe(false);
  });

  it('finds the first and the last stop', () => {
    const b = board(
      <>
        <Column value="a" title="A">
          {cards('a', ['plain', 'link', 'link', 'plain'])}
        </Column>
        <Column value="b" title="B">
          {cards('b', ['plain', 'plain'])}
        </Column>
      </>,
    );
    expect(edgeCard(b, 0, 'first')).toBe(1);
    expect(edgeCard(b, 0, 'last')).toBe(2);
    expect(edgeCard(b, 1, 'first')).toBeNull();
    expect(edgeCard(b, 1, 'last')).toBeNull();
  });

  it('picks the card of the next column whose middle is nearest, the upper one on a tie', () => {
    const b = board(
      <>
        <Column value="a" title="A">
          {cards('a', ['link', 'link', 'link'])}
        </Column>
        <Column value="b" title="B">
          {cards('b', ['link', 'link'])}
        </Column>
      </>,
    );
    const from = { column: 0, card: 1 };
    const at = (mids: number[]) => (p: NavPoint) =>
      p.column === 0 ? 140 : mids[p.card as number]!;
    expect(sideTarget(b, from, 1, at([40, 240]))).toEqual({ column: 1, card: 0 });
    expect(sideTarget(b, from, 1, at([60, 150]))).toEqual({ column: 1, card: 1 });
  });

  it('skips empty, loading and plain columns, and stops at a strip', () => {
    const b = board(
      <>
        <Column value="a" title="A">
          {cards('a', ['link'])}
        </Column>
        <Column value="empty" title="Empty" />
        <Column value="loading" title="Loading" loading>
          {cards('l', ['link'])}
        </Column>
        <Column value="plain" title="Plain">
          {cards('p', ['plain', 'plain'])}
        </Column>
        <Column value="strip" title="Strip" collapsible defaultCollapsed>
          {cards('s', ['link'])}
        </Column>
        <Column value="b" title="B">
          {cards('b', ['link'])}
        </Column>
      </>,
    );
    expect(sideTarget(b, { column: 0, card: 0 }, 1, centre)).toEqual({ column: 4, card: null });
    expect(sideTarget(b, { column: 4, card: null }, 1, centre)).toEqual({ column: 5, card: 0 });
    expect(sideTarget(b, { column: 5, card: 0 }, -1, centre)).toEqual({ column: 4, card: null });

    const both = board(
      <>
        <Column value="a" title="A">
          {cards('a', ['link'])}
        </Column>
        <Column value="x" title="X" collapsible defaultCollapsed loading />
      </>,
    );
    expect(sideTarget(both, { column: 0, card: 0 }, 1, centre)).toEqual({
      column: 1,
      card: null,
    });
  });

  it('does nothing at either end', () => {
    const b = board(
      <>
        <Column value="a" title="A">
          {cards('a', ['link'])}
        </Column>
        <Column value="b" title="B">
          {cards('b', ['link'])}
        </Column>
      </>,
    );
    expect(sideTarget(b, { column: 0, card: 0 }, -1, centre)).toBeNull();
    expect(sideTarget(b, { column: 1, card: 0 }, 1, centre)).toBeNull();

    const strips = board(
      <>
        <Column value="a" title="A" collapsible defaultCollapsed />
        <Column value="b" title="B" collapsible defaultCollapsed />
        <Column value="c" title="C" collapsible defaultCollapsed />
      </>,
    );
    expect(sideTarget(strips, { column: 0, card: null }, 1, centre)).toEqual({
      column: 1,
      card: null,
    });
    expect(sideTarget(strips, { column: 1, card: null }, 1, centre)).toEqual({
      column: 2,
      card: null,
    });
    expect(sideTarget(strips, { column: 2, card: null }, 1, centre)).toBeNull();
    expect(sideTarget(strips, { column: 0, card: null }, -1, centre)).toBeNull();
  });

  it('stops at the plain cards of a movable board', () => {
    const b = readBoard(
      <Column value="a" title="A">
        {cards('a', ['link', 'plain', 'link'])}
      </Column>,
      vi.fn(),
      undefined,
      { movable: true, sorted: false },
    );
    expect(cardBelow(b, { column: 0, card: 0 })).toBe(1);
    expect(cardAbove(b, { column: 0, card: 2 })).toBe(1);
    expect(edgeCard(b, 0, 'last')).toBe(2);
    expect(isStop(b.columns[0]!.cards[1]!)).toBe(true);
  });
});
