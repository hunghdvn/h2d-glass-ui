import { forwardRef, useImperativeHandle, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { Kanban, KanbanCard, KanbanColumn } from '../src/components/kanban/Kanban';
import type { KanbanCardMove, KanbanProps } from '../src/components/kanban/Kanban';

/**
 * Test fixture of the Kanban move tests: a deals board of five columns and a `MovingBoard` that
 * holds its data in state, as an app does. The words are the English defaults; a test that wants
 * other words passes `labels`.
 *
 * - Prospect (`prospect`): `p1`, `p2`, plain cards.
 * - Contact (`contact`): `c1`, `c2`, plain cards.
 * - Negotiation (`negotiation`): `n1` to `n4`, links to `#deal-<value>`. `n1` is titled
 *   "Gia hạn hợp đồng 2027". `n2` has a description and an app `<button>` in its children.
 * - Won (`won`): `w1`, locked, and `w2`, plain cards.
 * - Lost (`lost`): `l1`, `l2`, plain cards; collapsible and collapsed to start with.
 *
 * Every other card is titled by its value.
 */

export interface DealCard {
  value: string;
  title: string;
  href?: string;
  locked?: boolean;
  description?: string;
  /** Rendered as the card's children: a control of the app's. */
  withButton?: boolean;
}

export interface DealColumn {
  value: string;
  title: string;
  summary?: ReactNode;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  /** Drawn as loading: its cards are not drawn. */
  loading?: boolean;
  cards: DealCard[];
}

const plain = (...values: string[]): DealCard[] => values.map((value) => ({ value, title: value }));
const links = (...values: string[]): DealCard[] =>
  values.map((value) => ({
    value,
    title: value === 'n1' ? 'Gia hạn hợp đồng 2027' : value,
    href: `#deal-${value}`,
    ...(value === 'n2' ? { description: 'Công ty A', withButton: true } : null),
  }));

export const DEAL_COLUMNS: readonly DealColumn[] = [
  { value: 'prospect', title: 'Tiềm năng', cards: plain('p1', 'p2') },
  { value: 'contact', title: 'Tiếp cận', cards: plain('c1', 'c2') },
  { value: 'negotiation', title: 'Đàm phán', cards: links('n1', 'n2', 'n3', 'n4') },
  {
    value: 'won',
    title: 'Chốt thắng',
    cards: [{ value: 'w1', title: 'w1', locked: true }, ...plain('w2')],
  },
  {
    value: 'lost',
    title: 'Chốt thua',
    collapsible: true,
    defaultCollapsed: true,
    cards: plain('l1', 'l2'),
  },
];

/**
 * What the app does with a move: takes the card out of `from.column` at `from.index` and puts it
 * into `to.column` at `to.index` (an index in the column once the card is out). Returns new
 * columns; does not change `columns`.
 */
export function applyMove(columns: readonly DealColumn[], move: KanbanCardMove): DealColumn[] {
  const card = columns
    .find((column) => column.value === move.from.column)
    ?.cards.find((c) => c.value === move.card);
  if (!card) return [...columns];
  return columns.map((column) => {
    let cards = column.cards;
    if (column.value === move.from.column) cards = cards.filter((c, i) => i !== move.from.index);
    if (column.value === move.to.column) {
      cards = [...cards.slice(0, move.to.index), card, ...cards.slice(move.to.index)];
    }
    return cards === column.cards ? column : { ...column, cards };
  });
}

/**
 * App-driven edits a test makes to a `MovingBoard` through its `controls` ref. Two of them in one
 * `act` are one commit: `removeCard` then `addCard` is a move that the app makes by itself.
 */
export interface MovingBoardControls {
  removeCard(value: string): void;
  addCard(column: string, card: DealCard, index?: number): void;
  setSummary(column: string, summary: ReactNode): void;
  /** Starts or stops a column loading. */
  setLoading(column: string, loading: boolean): void;
}

export interface MovingBoardProps extends Omit<KanbanProps, 'children'> {
  /** The columns to start from. `DEAL_COLUMNS` by default. */
  columns?: readonly DealColumn[];
  /**
   * How the app answers `onCardMove` once it has been called (the prop is called first):
   * `'now'` (default) applies the move at once, `'never'` refuses it by not applying it, and a
   * function gets `apply` and calls it when the test wants the answer to come.
   */
  answer?: 'now' | 'never' | ((apply: () => void) => void);
  /** Gets the handle for app-driven edits. */
  controls?: Ref<MovingBoardControls>;
}

function MovingBoardImpl(
  {
    columns: initial = DEAL_COLUMNS,
    answer = 'now',
    controls,
    onCardMove,
    ...props
  }: MovingBoardProps,
  ref: Ref<HTMLDivElement>,
) {
  const [columns, setColumns] = useState<readonly DealColumn[]>(initial);
  const [summaries, setSummaries] = useState<Record<string, ReactNode>>({});
  useImperativeHandle(controls, () => ({
    removeCard: (value) =>
      setColumns((now) =>
        now.map((column) => ({ ...column, cards: column.cards.filter((c) => c.value !== value) })),
      ),
    addCard: (to, card, index) =>
      setColumns((now) =>
        now.map((column) => {
          if (column.value !== to) return column;
          const at = index ?? column.cards.length;
          return {
            ...column,
            cards: [...column.cards.slice(0, at), card, ...column.cards.slice(at)],
          };
        }),
      ),
    setSummary: (column, summary) => setSummaries((now) => ({ ...now, [column]: summary })),
    setLoading: (to, loading) =>
      setColumns((now) =>
        now.map((column) => (column.value === to ? { ...column, loading } : column)),
      ),
  }));
  return (
    <Kanban
      ref={ref}
      aria-label="Pipeline"
      {...props}
      onCardMove={(move) => {
        onCardMove?.(move);
        const apply = () => setColumns((now) => applyMove(now, move));
        if (answer === 'now') apply();
        else if (typeof answer === 'function') answer(apply);
      }}
    >
      {columns.map((column) => (
        <KanbanColumn
          key={column.value}
          value={column.value}
          title={column.title}
          summary={summaries[column.value] ?? column.summary}
          collapsible={column.collapsible}
          defaultCollapsed={column.defaultCollapsed}
          loading={column.loading}
        >
          {column.cards.map((card) => (
            <KanbanCard
              key={card.value}
              value={card.value}
              title={card.title}
              href={card.href}
              locked={card.locked}
              description={card.description}
            >
              {card.withButton ? <button type="button">Gọi</button> : null}
            </KanbanCard>
          ))}
        </KanbanColumn>
      ))}
    </Kanban>
  );
}

/** A deals board that holds its data in state and applies the moves it is asked for. */
export const MovingBoard = forwardRef<HTMLDivElement, MovingBoardProps>(MovingBoardImpl);
