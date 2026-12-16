import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { markPart } from '../../internal/collect-children';
import { IS_REACT_19 } from '../../internal/react-version';
import { layoutSignature, nameOf, readBoard } from './kanban-structure';
import type { Board } from './kanban-structure';
import type { KanbanCardProps, KanbanColumnProps } from './types';

const Column = markPart((() => null) as (props: KanbanColumnProps) => null, 'kanban-column');
const Card = markPart((() => null) as (props: KanbanCardProps) => null, 'kanban-card');
function Wrapper() {
  return <Column value="w" title="W" />;
}
function DealCard({ deal }: { deal: string }) {
  return <Card value={deal} title={deal} />;
}

const shape = (board: Board) =>
  board.columns.map((c) => [c.key, c.cards.map((k) => [k.key, k.index])]);

const W1 =
  '<Kanban> has a child that is not a <KanbanColumn>; it is left out. Map your data to KanbanColumn elements: a component of your own that renders one is not read.';
const W2 =
  '<Kanban> has two columns with the same value; the later one is drawn, but no card moves to it or out of it. Give each column a value of its own.';
const W3 =
  '<Kanban> has two cards with the same value; the later one is drawn, but it never moves. Give each card a value of its own.';
const W7 =
  '<KanbanColumn> has a child that is not a <KanbanCard>; it is left out. Map your data to KanbanCard elements: a component of your own that renders one is not read.';
const W8 =
  '<KanbanColumn> title is not text; pass textValue. Until then the column is named by its value.';
const W9 =
  "<KanbanColumn> tone is 'neutral', 'accent', 'success', 'warning' or 'danger'; 'neutral' is used.";
const W10 =
  '<KanbanColumn> count is not a whole number of 0 or more; the number of cards given is shown.';
const W11 = '<KanbanColumn> limit is not a whole number of 0 or more; the column has no limit.';
const W12 =
  '<KanbanColumn> collapsed or defaultCollapsed is set without collapsible; the column is collapsed all the same, but once open it has no button to collapse it.';
const W13 =
  '<KanbanColumn> collapsed is set without onCollapsedChange, so the column stays as it is. Use defaultCollapsed for a column the user opens and closes.';
const W15 =
  '<KanbanCard> title is not text; pass textValue. Until then the card is named by its value.';
const W16 = '<KanbanCard> has both href and onSelect; the href wins and onSelect is ignored.';
const W17 = '<KanbanCard> renderLink has no effect without href.';

function read(children: ReactNode, toggled?: ReadonlyMap<string | number, boolean>) {
  const warn = vi.fn();
  return { board: readBoard(children, warn, toggled), warn };
}

describe('readBoard', () => {
  it('gives two cards with the same value in one column React keys of their own', () => {
    const { board } = read(
      <Column value="a" title="A">
        <Card value={7} title="x" />
        <Card value={7} title="y" />
        <Card value={8} title="z" />
      </Column>,
    );
    const cards = board.columns[0]!.cards;
    expect(new Set(cards.map((k) => k.reactKey)).size).toBe(3);
    expect(cards.map((k) => k.duplicate)).toEqual([false, true, false]);
  });

  it('reads columns and cards through Fragments, arrays and nested arrays', () => {
    const { board, warn } = read(
      <>
        <Column value="a" title="Alpha" textValue="  Prospects ">
          <Card value="a1" title="One" href="#1" />
          {[
            <Card key="a2" value="a2" title="Two" onSelect={() => {}} />,
            [<Card key="a3" value="a3" title="Three" />],
          ]}
        </Column>
        {[
          <Column key="b" value="b" title="Beta">
            <>
              <Card value="b1" title="Four" />
            </>
          </Column>,
        ]}
        <Column value="c" title="Gamma" />
      </>,
    );
    expect(shape(board)).toEqual([
      [
        'a',
        [
          ['a1', 0],
          ['a2', 1],
          ['a3', 2],
        ],
      ],
      ['b', [['b1', 0]]],
      ['c', []],
    ]);
    expect(board.columns.map((c) => c.name)).toEqual(['Prospects', 'Beta', 'Gamma']);
    expect(board.columns[0]?.cards.map((k) => [k.name, k.pressable])).toEqual([
      ['One', true],
      ['Two', true],
      ['Three', false],
    ]);
    expect(board.columns[0]?.count).toBe(3);
    expect(warn).not.toHaveBeenCalled();
  });

  // Only Server Components hand a child over as a lazy reference, and they need React 19.
  it.runIf(IS_REACT_19)('reads a column and a card handed over as lazy references', () => {
    const lazy = (resolved: unknown) => ({
      $$typeof: Symbol.for('react.lazy'),
      _payload: resolved,
      _init: (x: unknown) => x,
    });
    const card = lazy(<Card value="a1" title="One" />) as unknown as ReactNode;
    const column = lazy(
      <Column value="a" title="Alpha">
        {card}
        <Card value="a2" title="Two" />
      </Column>,
    ) as unknown as ReactNode;
    const { board, warn } = read([column, <Column key="b" value="b" title="Beta" />]);
    expect(shape(board)).toEqual([
      [
        'a',
        [
          ['a1', 0],
          ['a2', 1],
        ],
      ],
      ['b', []],
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('leaves out what is not a column, each time with the same warning', () => {
    const { board, warn } = read(
      <>
        <div />
        chữ
        <Card value="x" title="x" />
        <Wrapper />
        {'   '}
        <Column value="a" title="Alpha" />
      </>,
    );
    expect(shape(board)).toEqual([['a', []]]);
    expect(warn).toHaveBeenCalledTimes(4);
    expect(warn.mock.calls.every(([message]) => message === W1)).toBe(true);
  });

  it('leaves out what is not a card, and numbers the rest from 0', () => {
    // Review Focus 1.
    const { board, warn } = read(
      <Column value="col" title="C">
        <Card value="a" title="A" />
        <DealCard deal="b" />
        <p />
        <Card value="c" title="C" />
      </Column>,
    );
    expect(shape(board)).toEqual([
      [
        'col',
        [
          ['a', 0],
          ['c', 1],
        ],
      ],
    ]);
    expect(board.columns[0]?.count).toBe(2);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls.every(([message]) => message === W7)).toBe(true);
  });

  it('names a column and a card', () => {
    const { board, warn } = read(
      <>
        <Column value="a" title="Title" textValue="Said" />
        <Column value="b" title="Title b" />
        <Column value={7} title={42} />
        <Column value="d" title={<b>x</b>}>
          <Card value="k1" title={<i>y</i>} />
          <Card value="k2" title={42} />
          <Card value="k3" title="Plain" textValue="Said card" />
        </Column>
      </>,
    );
    expect(board.columns.map((c) => c.name)).toEqual(['Said', 'Title b', '42', 'd']);
    expect(board.columns[3]?.cards.map((k) => k.name)).toEqual(['k1', '42', 'Said card']);
    expect(warn.mock.calls.map(([message]) => message)).toEqual([W8, W15]);
    expect(nameOf({ title: '  ' })).toBeNull();
    expect(nameOf({ title: '  ', textValue: ' ' })).toBeNull();
    expect(nameOf({ title: <b>x</b> })).toBeNull();
  });

  it('marks a later column or card with a value already used, and keeps both', () => {
    const { board, warn } = read(
      <>
        <Column value="a" title="A">
          <Card value={7} title="x" />
          <Card value={1} title="y" />
          <Card value="1" title="z" />
        </Column>
        <Column value="a" title="A again">
          <Card value={7} title="x again" />
        </Column>
      </>,
    );
    expect(board.columns.map((c) => c.duplicate)).toEqual([false, true]);
    expect(board.columns[0]?.cards.map((k) => k.duplicate)).toEqual([false, false, false]);
    expect(board.columns[1]?.cards.map((k) => k.duplicate)).toEqual([true]);
    expect(warn.mock.calls.map(([message]) => message)).toEqual([W2, W3]);
    expect(new Set(board.columns.map((c) => c.reactKey)).size).toBe(2);
    const keys = board.columns.flatMap((c) => c.cards.map((k) => k.reactKey));
    expect(board.columns[0]?.cards.map((k) => k.reactKey)).toHaveLength(
      new Set(board.columns[0]?.cards.map((k) => k.reactKey)).size,
    );
    expect(keys).toHaveLength(4);
  });

  it('checks tone, count and limit', () => {
    const cards = [1, 2, 3, 4, 5].map((n) => <Card key={n} value={n} title={`c${n}`} />);
    const one = (props: Partial<KanbanColumnProps>) =>
      read(
        <Column value="a" title="A" {...props}>
          {cards}
        </Column>,
      );
    const tone = one({ tone: 'info' as never });
    expect(tone.board.columns[0]?.tone).toBe('neutral');
    expect(tone.warn.mock.calls).toEqual([[W9]]);
    expect(one({ tone: 'danger' }).board.columns[0]?.tone).toBe('danger');
    // Review Focus 3.
    expect(one({ count: 2 }).board.columns[0]?.count).toBe(2);
    expect(one({}).board.columns[0]?.count).toBe(5);
    for (const count of [-1, 1.5, NaN]) {
      const { board, warn } = one({ count });
      expect(board.columns[0]?.count).toBe(5);
      expect(warn.mock.calls).toEqual([[W10]]);
    }
    expect(one({ limit: 0 }).board.columns[0]?.limit).toBe(0);
    expect(one({ limit: 3 }).board.columns[0]?.limit).toBe(3);
    const bad = one({ limit: -2 });
    expect(bad.board.columns[0]?.limit).toBeUndefined();
    expect(bad.warn.mock.calls).toEqual([[W11]]);
  });

  it('takes collapsed, then what the user toggled, then defaultCollapsed', () => {
    const collapsedOf = (
      props: Partial<KanbanColumnProps>,
      toggled?: ReadonlyMap<string | number, boolean>,
    ) => {
      const { board, warn } = read(<Column value="k" title="K" {...props} />, toggled);
      return { collapsed: board.columns[0]?.collapsed, warn };
    };
    expect(collapsedOf({ defaultCollapsed: true, collapsible: true })).toMatchObject({
      collapsed: true,
    });
    expect(collapsedOf({})).toMatchObject({ collapsed: false });
    const toggled = new Map([['k', false]]);
    expect(collapsedOf({ defaultCollapsed: true, collapsible: true }, toggled).collapsed).toBe(
      false,
    );
    const opened = collapsedOf(
      { collapsed: false, collapsible: true, onCollapsedChange: () => {} },
      new Map([['k', true]]),
    );
    expect(opened.collapsed).toBe(false);
    expect(opened.warn).not.toHaveBeenCalled();
    const loose = collapsedOf({ defaultCollapsed: true });
    expect(loose.collapsed).toBe(true);
    expect(loose.warn.mock.calls).toEqual([[W12]]);
    const noHandler = collapsedOf({ collapsed: true, collapsible: true });
    expect(noHandler.collapsed).toBe(true);
    expect(noHandler.warn.mock.calls).toEqual([[W13]]);
    const { board } = read(<Column value="k" title="K" loading />);
    expect(board.columns[0]?.loading).toBe(true);
  });

  it('warns about a card with href and onSelect, or renderLink without href', () => {
    const both = read(
      <Column value="a" title="A">
        <Card value="x" title="x" href="#x" onSelect={() => {}} />
      </Column>,
    );
    expect(both.warn.mock.calls).toEqual([[W16]]);
    const link = read(
      <Column value="a" title="A">
        <Card value="x" title="x" renderLink={(p) => <a {...p}>{p.children}</a>} />
        <Card value="y" title="y" href="#y" renderLink={(p) => <a {...p}>{p.children}</a>} />
      </Column>,
    );
    expect(link.warn.mock.calls).toEqual([[W17]]);
  });
});

describe('layoutSignature', () => {
  const sig = (children: ReactNode, toggled?: ReadonlyMap<string | number, boolean>) =>
    layoutSignature(read(children, toggled).board);
  const base = (title = 'One', description = 'd') => (
    <>
      <Column value="a" title="A" collapsible>
        <Card value="x" title={title} description={description} />
        <Card value="y" title="Y" />
      </Column>
      <Column value="b" title="B" />
    </>
  );

  it('changes when a card moves, the order changes, or a column collapses or loads, and not for content', () => {
    const start = sig(base());
    const moved = sig(
      <>
        <Column value="a" title="A" collapsible>
          <Card value="y" title="Y" />
        </Column>
        <Column value="b" title="B">
          <Card value="x" title="One" />
        </Column>
      </>,
    );
    const reordered = sig(
      <>
        <Column value="a" title="A" collapsible>
          <Card value="y" title="Y" />
          <Card value="x" title="One" />
        </Column>
        <Column value="b" title="B" />
      </>,
    );
    const columnsSwapped = sig(
      <>
        <Column value="b" title="B" />
        <Column value="a" title="A" collapsible>
          <Card value="x" title="One" />
          <Card value="y" title="Y" />
        </Column>
      </>,
    );
    const collapsed = sig(base(), new Map([['a', true]]));
    const loading = sig(
      <>
        <Column value="a" title="A" collapsible loading>
          <Card value="x" title="One" />
          <Card value="y" title="Y" />
        </Column>
        <Column value="b" title="B" />
      </>,
    );
    const all = [start, moved, reordered, columnsSwapped, collapsed, loading];
    expect(new Set(all).size).toBe(all.length);
    expect(sig(base('Other title', 'other'))).toBe(start);
  });

  it('keeps the type of a key: 1 is not "1"', () => {
    const one = (value: string | number) =>
      sig(
        <Column value="a" title="A">
          <Card value={value} title="x" />
        </Column>,
      );
    expect(one(1)).not.toBe(one('1'));
  });

  it('marks the stops and the movable cards of a movable board', () => {
    const children = (
      <>
        <Column value="a" title="A">
          <Card value="link" title="L" href="#" />
          <Card value="plain" title="P" />
          <Card value="locked" title="K" locked />
          <Card value="plain" title="P again" />
        </Column>
        <Column value="a" title="A again">
          <Card value="other" title="O" />
        </Column>
      </>
    );
    const warn = vi.fn();
    const movable = readBoard(children, warn, undefined, { movable: true, sorted: false });
    expect(movable.movable).toBe(true);
    expect(movable.sorted).toBe(false);
    expect(movable.columns[0]!.cards.map((k) => k.stop)).toEqual([true, true, true, true]);
    expect(movable.columns[0]!.cards.map((k) => k.movable)).toEqual([true, true, false, false]);
    expect(movable.columns[1]!.cards.map((k) => [k.stop, k.movable])).toEqual([[true, false]]);

    const { board } = read(children);
    expect(board.movable).toBe(false);
    expect(board.columns[0]!.cards.map((k) => k.stop)).toEqual([true, false, false, false]);
    expect(board.columns[0]!.cards.map((k) => k.stop)).toEqual(
      board.columns[0]!.cards.map((k) => k.pressable),
    );
    expect(board.columns[0]!.cards.map((k) => k.movable)).toEqual([false, false, false, false]);

    const sortedOnly = readBoard(children, warn, undefined, { movable: false, sorted: true });
    expect(sortedOnly.sorted).toBe(false);
    const sorted = readBoard(children, warn, undefined, { movable: true, sorted: true });
    expect(sorted.sorted).toBe(true);
  });
});
