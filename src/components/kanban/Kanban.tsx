'use client';

import { clsx } from 'clsx';
import { forwardRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { markPart } from '../../internal/collect-children';
import { devWarn } from '../../internal/warn';
import { withDefaults } from '../../internal/with-defaults';
import { readBoard } from './kanban-structure';
import type { BoardColumn } from './kanban-structure';
import { defaultKanbanLabels } from './labels';
import { ColumnView } from './parts/Column';
import { StripView } from './parts/Strip';
import type { KanbanCardProps, KanbanColumnProps, KanbanKey, KanbanProps } from './types';

export type {
  KanbanCardLinkProps,
  KanbanCardProps,
  KanbanColumnProps,
  KanbanKey,
  KanbanProps,
  KanbanTone,
} from './types';
export type { KanbanLabels } from './labels';

const LEVELS: readonly unknown[] = [2, 3, 4, 5, 6];

/** The width a `columnWidth` gives, or `null` when it is not a usable length. */
function widthOf(columnWidth: unknown): string | null {
  if (typeof columnWidth === 'number') {
    return Number.isFinite(columnWidth) && columnWidth > 0 ? `${columnWidth}px` : null;
  }
  if (typeof columnWidth === 'string') return columnWidth.trim() === '' ? null : columnWidth;
  return null;
}

/**
 * A board of columns of cards, read-only here. The columns and cards are read from `children`
 * without rendering them, so write them in the component that renders the Kanban.
 */
export const Kanban = forwardRef<HTMLDivElement, KanbanProps>(function Kanban(
  {
    children,
    columnWidth,
    headingLevel: levelProp = 3,
    renderLink,
    locale = 'en-US',
    labels,
    className,
    style,
    ...props
  },
  ref,
) {
  const words = withDefaults(defaultKanbanLabels, labels);
  const [toggled, setToggled] = useState<ReadonlyMap<KanbanKey, boolean>>(() => new Map());
  const board = readBoard(children, devWarn, toggled);

  let headingLevel = levelProp;
  if (!LEVELS.includes(levelProp)) {
    devWarn('<Kanban> headingLevel is 2, 3, 4, 5 or 6; 3 is used.');
    headingLevel = 3;
  }
  let width: string | null = null;
  if (columnWidth !== undefined) {
    width = widthOf(columnWidth);
    if (width === null) {
      devWarn('<Kanban> columnWidth is a number of pixels above 0 or a CSS length; 300px is used.');
    }
  }

  // `pressed` is the button that was pressed; the keys of Task 6 use it to place the focus.
  const toggle = (column: BoardColumn, next: boolean) => {
    if (column.props.collapsed === undefined) {
      setToggled((previous) => new Map(previous).set(column.key, next));
    }
    column.props.onCollapsedChange?.(next);
  };

  const named = props['aria-label'] !== undefined || props['aria-labelledby'] !== undefined;
  const rootStyle: CSSProperties | undefined =
    width === null ? style : ({ '--flg-kanban-column-width': width, ...style } as CSSProperties);
  return (
    <div
      ref={ref}
      role={named ? 'group' : undefined}
      {...props}
      className={clsx('flg-kanban', className)}
      style={rootStyle}
    >
      <div className="flg-kanban-scroller">
        {board.columns.map((column) =>
          column.collapsed ? (
            <StripView
              key={column.reactKey}
              column={column}
              headingLevel={headingLevel}
              labels={words}
              locale={locale}
              onToggle={toggle}
            />
          ) : (
            <ColumnView
              key={column.reactKey}
              column={column}
              headingLevel={headingLevel}
              labels={words}
              locale={locale}
              renderLink={renderLink}
              onToggle={toggle}
            />
          ),
        )}
      </div>
    </div>
  );
});

/**
 * A column of a Kanban. It renders nothing itself: the Kanban reads its props. Write it as a
 * child of the Kanban.
 */
export const KanbanColumn = markPart(function KanbanColumn(props: KanbanColumnProps): null {
  void props;
  devWarn(
    '<KanbanColumn> rendered outside <Kanban>. Write the columns as children of the Kanban: a component of your own that renders a KanbanColumn is not read.',
  );
  return null;
}, 'kanban-column');

/**
 * A card of a column. It renders nothing itself: the Kanban reads its props. Write it as a child
 * of a KanbanColumn.
 */
export const KanbanCard = markPart(function KanbanCard(props: KanbanCardProps): null {
  void props;
  devWarn(
    '<KanbanCard> rendered outside <Kanban>. Write the cards as children of a KanbanColumn: a component of your own that renders a KanbanCard is not read.',
  );
  return null;
}, 'kanban-card');
