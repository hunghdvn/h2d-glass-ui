import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { markPart } from '../../internal/collect-children';
import { defaultKanbanLabels } from './labels';
import {
  W_CAN_MOVE_THROWS,
  W_CAN_MOVE_VALUE,
  askOf,
  menuState,
  moveSideways,
  moveToColumn,
  moveTo,
  moveWithin,
  placeOfCard,
  sentenceOf,
} from './kanban-move';
import type { Ask } from './kanban-move';
import { readBoard } from './kanban-structure';
import type { KanbanCardProps, KanbanColumnProps } from './types';

const Column = markPart((() => null) as (props: KanbanColumnProps) => null, 'kanban-column');
const Card = markPart((() => null) as (props: KanbanCardProps) => null, 'kanban-card');

function cards(prefix: string, count: number, locked?: number): ReactNode[] {
  return Array.from({ length: count }, (_, i) => (
    <Card key={i} value={`${prefix}${i}`} title={`${prefix}${i}`} locked={i === locked} />
  ));
}

function columns(locked?: number): ReactNode {
  return (
    <>
      <Column value="a" title="A">
        {cards('a', 4, locked)}
      </Column>
      <Column value="b" title="B">
        {cards('b', 2)}
      </Column>
      <Column value="c" title="C" />
      <Column value="d" title="D" loading />
      <Column value="e" title="E" collapsible defaultCollapsed>
        {cards('e', 5)}
      </Column>
      <Column value="f" title="F">
        {cards('f', 1)}
      </Column>
    </>
  );
}

function board(sorted = false, locked?: number) {
  return readBoard(columns(locked), vi.fn(), undefined, { movable: true, sorted });
}

const takes = () => vi.fn<Ask>(() => true);

describe('kanban-move', () => {
  it('moves up, down, to the top and to the bottom of its column, and holds at the edges', () => {
    const b = board();
    const up = moveWithin(b, { column: 0, card: 1 }, -1);
    expect(up).toEqual({
      kind: 'move',
      move: {
        card: 'a1',
        from: { column: 'a', index: 1 },
        to: { column: 'a', index: 0, after: null, before: 'a0' },
      },
    });
    expect(moveWithin(b, { column: 0, card: 1 }, 1)).toMatchObject({
      move: { to: { column: 'a', index: 2, after: 'a2', before: 'a3' } },
    });
    expect(moveWithin(b, { column: 0, card: 2 }, 'top')).toMatchObject({
      move: { to: { index: 0, after: null, before: 'a0' } },
    });
    expect(moveWithin(b, { column: 0, card: 1 }, 'bottom')).toMatchObject({
      move: { to: { index: 3, after: 'a3', before: null } },
    });
    expect(moveWithin(b, { column: 0, card: 0 }, -1)).toBeNull();
    expect(moveWithin(b, { column: 0, card: 0 }, 'top')).toBeNull();
    expect(moveWithin(b, { column: 0, card: 3 }, 1)).toBeNull();
    expect(moveWithin(b, { column: 0, card: 3 }, 'bottom')).toBeNull();
  });

  it('keeps the place across columns and clamps it', () => {
    const b = board();
    expect(moveSideways(b, { column: 0, card: 3 }, 1, takes())).toMatchObject({
      kind: 'move',
      move: { to: { column: 'b', index: 2, after: 'b1', before: null } },
    });
    expect(moveSideways(b, { column: 0, card: 1 }, 1, takes())).toMatchObject({
      move: { to: { column: 'b', index: 1, after: 'b0', before: 'b1' } },
    });
  });

  it('puts a card at the top of an empty, loading or collapsed column, with no neighbours', () => {
    const b = board();
    expect(moveTo(b, { column: 0, card: 1 }, 2, 0)).toEqual({
      card: 'a1',
      from: { column: 'a', index: 1 },
      to: { column: 'c', index: 0, after: null, before: null },
    });
    const [, B, C] = b.columns;
    const skip: Ask = (_card, _from, to) => (to === B || to === C ? 'no' : true);
    // D is loading: the first column that takes the card.
    expect(moveSideways(b, { column: 0, card: 1 }, 1, skip)).toMatchObject({
      move: { to: { column: 'd', index: 0, after: null, before: null } },
    });
    const skipD: Ask = (_card, _from, to) => (to.key === 'e' ? true : 'no');
    // E is collapsed.
    expect(moveSideways(b, { column: 0, card: 1 }, 1, skipD)).toMatchObject({
      move: { to: { column: 'e', index: 0, after: null, before: null } },
    });
  });

  it('skips refusing columns and says the first refusal when none takes it', () => {
    const b = board();
    const [A, B] = b.columns;
    const ask = vi.fn<Ask>((_card, _from, to) => (to === B ? 'Cần lý do' : true));
    expect(moveSideways(b, { column: 0, card: 0 }, 1, ask)).toMatchObject({
      move: { to: { column: 'c' } },
    });
    expect(ask).not.toHaveBeenCalledWith(expect.anything(), A, A);
    const refuse: Ask = (_card, _from, to) => (to === B ? 'Cần lý do' : '');
    expect(moveSideways(b, { column: 0, card: 0 }, 1, refuse)).toEqual({
      kind: 'refused',
      column: B,
      reason: 'Cần lý do',
    });
    expect(moveSideways(b, { column: 5, card: 0 }, 1, takes())).toBeNull();
    expect(moveSideways(b, { column: 0, card: 0 }, -1, takes())).toBeNull();
  });

  it('refuses a locked card and moves nothing in a sorted board', () => {
    const ask = takes();
    const locked = board(false, 2);
    expect(moveWithin(locked, { column: 0, card: 2 }, 1)).toEqual({ kind: 'locked' });
    expect(moveSideways(locked, { column: 0, card: 2 }, 1, ask)).toEqual({ kind: 'locked' });
    expect(ask).not.toHaveBeenCalled();

    const sorted = board(true);
    expect(moveWithin(sorted, { column: 0, card: 1 }, 1)).toEqual({ kind: 'sorted' });
    expect(moveSideways(sorted, { column: 0, card: 1 }, 1, takes())).toMatchObject({
      move: { to: { column: 'b', index: 0, after: null, before: null } },
    });
  });

  it('passes over duplicate columns and leaves duplicate cards where they are', () => {
    const b = readBoard(
      <>
        <Column value="x" title="X">
          <Card value="x0" title="x0" />
          <Card value="x0" title="x0 again" />
        </Column>
        <Column value="x" title="X again" />
        <Column value="y" title="Y" />
      </>,
      vi.fn(),
      undefined,
      { movable: true, sorted: false },
    );
    const ask = takes();
    expect(moveSideways(b, { column: 0, card: 0 }, 1, ask)).toMatchObject({
      move: { to: { column: 'y' } },
    });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(moveWithin(b, { column: 0, card: 1 }, -1)).toBeNull();
    expect(moveSideways(b, { column: 0, card: 1 }, 1, ask)).toBeNull();
    expect(moveToColumn(b, { column: 0, card: 0 }, 1)).toBeNull();
  });

  it('moves a card to a chosen column', () => {
    const b = board();
    expect(moveToColumn(b, { column: 0, card: 3 }, 1)).toMatchObject({
      to: { column: 'b', index: 2, after: 'b1', before: null },
    });
    expect(moveToColumn(b, { column: 0, card: 1 }, 1)).toMatchObject({
      to: { column: 'b', index: 1, after: 'b0', before: 'b1' },
    });
    expect(moveToColumn(b, { column: 0, card: 1 }, 3)).toMatchObject({
      to: { column: 'd', index: 0, after: null, before: null },
    });
    expect(moveToColumn(b, { column: 0, card: 1 }, 4)).toMatchObject({
      to: { column: 'e', index: 0, after: null, before: null },
    });
    expect(moveToColumn(b, { column: 0, card: 1 }, 0)).toBeNull();
  });

  it('asks canMove and reads its answers', () => {
    const warn = vi.fn();
    const answer = (value: unknown) => {
      const b = board();
      const [A, B] = b.columns;
      return askOf(() => value as boolean, warn)(A!.cards[0]!, A!, B!);
    };
    expect(answer(true)).toBe(true);
    expect(answer(false)).toBe('');
    expect(answer('')).toBe('');
    expect(answer('Cần lý do')).toBe('Cần lý do');
    expect(warn).not.toHaveBeenCalled();
    expect(answer(undefined)).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenLastCalledWith(W_CAN_MOVE_VALUE);
    expect(answer(42)).toBe(true);

    const throwing = vi.fn();
    const b = board();
    const [A, B] = b.columns;
    const ask = askOf(() => {
      throw new Error('x');
    }, throwing);
    expect(ask(A!.cards[0]!, A!, B!)).toBe('');
    expect(throwing).toHaveBeenCalledWith(W_CAN_MOVE_THROWS);

    expect(askOf(undefined, vi.fn())(A!.cards[0]!, A!, B!)).toBe(true);
    const seen = vi.fn(() => true);
    askOf(seen, vi.fn())(A!.cards[0]!, A!, B!);
    expect(seen).toHaveBeenCalledWith('a0', 'a', 'b');
  });

  it('builds the menu of a card', () => {
    const b = board();
    const [, B] = b.columns;
    const ask = vi.fn<Ask>((_card, _from, to) => (to === B ? 'no' : true));
    const menu = menuState(b, { column: 0, card: 0 }, ask);
    expect(menu.columns.map((c) => c.name)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(menu.columns[0]).toMatchObject({ current: true, disabled: false, keys: null });
    expect(menu.columns[1]).toMatchObject({ disabled: true, keys: null });
    expect(menu.columns[2]).toMatchObject({ disabled: false, keys: 'mod+shift+right' });
    expect(menu.columns.some((c) => c.keys === 'mod+shift+left')).toBe(false);
    expect(ask).toHaveBeenCalledTimes(5);
    expect(menu.within).toEqual({ first: true, last: false });
    expect(menuState(b, { column: 0, card: 3 }, takes()).within).toEqual({
      first: false,
      last: true,
    });
    expect(menuState(b, { column: 1, card: 0 }, takes()).columns[0]!.keys).toBe('mod+shift+left');
    expect(menuState(board(true), { column: 0, card: 0 }, takes()).within).toBeNull();
  });

  it('disables a duplicate column in the menu and never asks it', () => {
    const b = readBoard(
      <>
        <Column value="x" title="X">
          <Card value="x0" title="x0" />
        </Column>
        <Column value="x" title="X again" />
        <Column value="y" title="Y" />
      </>,
      vi.fn(),
      undefined,
      { movable: true, sorted: false },
    );
    const ask = takes();
    const menu = menuState(b, { column: 0, card: 0 }, ask);
    expect(menu.columns[1]).toMatchObject({ disabled: true, keys: null });
    expect(menu.columns[2]).toMatchObject({ disabled: false, keys: 'mod+shift+right' });
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('says the sentence of spec 3.3', () => {
    const b = board();
    const at = { column: 0, card: 1 };
    const say = (column: number, index: number, board_ = b) =>
      sentenceOf(board_, { ...moveTo(board_, at, column, index) }, defaultKanbanLabels);
    expect(say(1, 1)).toBe('a1 moved to B, position 2 of 3');
    expect(say(0, 2)).toBe('a1 moved to A, position 3 of 4');
    expect(say(4, 0)).toBe('a1 moved to the top of E, which is collapsed');
    expect(say(3, 0)).toBe('a1 moved to D, position 1 of 1');
    const sorted = board(true);
    expect(say(1, 0, sorted)).toBe('a1 moved to B');
  });

  it('finds the card and the column of a sentence by keys as the board compares them', () => {
    // `NaN` is a number like any other key (SameValueZero, as a Set has it).
    const b = readBoard(
      <>
        <Column value={NaN} title="Odd">
          <Card value={NaN} title="Odd card" />
          <Card value={1} title="One" />
        </Column>
        <Column value="b" title="B" />
      </>,
      vi.fn(),
      undefined,
      { movable: true, sorted: false },
    );
    const at = { column: 0, card: 0 };
    expect(sentenceOf(b, moveTo(b, at, 1, 0), defaultKanbanLabels)).toBe(
      'Odd card moved to B, position 1 of 1',
    );
    expect(sentenceOf(b, moveTo(b, at, 0, 1), defaultKanbanLabels)).toBe(
      'Odd card moved to Odd, position 2 of 2',
    );
  });

  it('clamps the place it is given to the cards of the target', () => {
    const b = board();
    expect(moveTo(b, { column: 0, card: 0 }, 1, 5)).toEqual({
      card: 'a0',
      from: { column: 'a', index: 0 },
      to: { column: 'b', index: 2, after: 'b1', before: null },
    });
    expect(moveTo(b, { column: 0, card: 1 }, 0, 9).to).toEqual({
      column: 'a',
      index: 3,
      after: 'a3',
      before: null,
    });
    expect(moveTo(b, { column: 0, card: 0 }, 1, -2).to).toEqual({
      column: 'b',
      index: 0,
      after: null,
      before: 'b0',
    });
    expect(moveTo(b, { column: 0, card: 0 }, 2, 1).to).toEqual({
      column: 'c',
      index: 0,
      after: null,
      before: null,
    });
  });

  it("never asks canMove about the card's own column", () => {
    const b = board();
    const ask = takes();
    const at = { column: 1, card: 0 };
    moveSideways(b, at, -1, ask);
    moveSideways(b, at, 1, ask);
    menuState(b, at, ask);
    expect(ask.mock.calls.map(([, f, t]) => `${f.key}>${t.key}`)).toEqual([
      'b>a',
      'b>c',
      'b>a',
      'b>c',
      'b>d',
      'b>e',
      'b>f',
    ]);
  });

  it('checks a duplicate card before a locked one, and moves to the top of a column of a sorted board', () => {
    const dup = readBoard(
      <>
        <Column value="x" title="X">
          <Card value="x0" title="x0" />
          <Card value="x0" title="x0 locked" locked />
        </Column>
        <Column value="y" title="Y" />
      </>,
      vi.fn(),
      undefined,
      { movable: true, sorted: false },
    );
    expect(moveWithin(dup, { column: 0, card: 1 }, -1)).toBeNull();
    expect(moveSideways(dup, { column: 0, card: 1 }, 1, takes())).toBeNull();
    expect(moveToColumn(board(true), { column: 0, card: 2 }, 1)).toEqual({
      card: 'a2',
      from: { column: 'a', index: 2 },
      to: { column: 'b', index: 0, after: null, before: null },
    });
    expect(menuState(board(true), { column: 0, card: 2 }, takes()).columns[1]!.keys).toBe(
      'mod+shift+right',
    );
  });

  it('finds a card by its key', () => {
    const b = board();
    expect(placeOfCard(b, 'b1')).toEqual({ column: 1, card: 1 });
    // A collapsed column's cards are on the board.
    expect(placeOfCard(b, 'e4')).toEqual({ column: 4, card: 4 });
    expect(placeOfCard(b, 'zz')).toBeNull();
  });
});
