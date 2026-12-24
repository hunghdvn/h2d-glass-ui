import { clsx } from 'clsx';
import { useId, useRef } from 'react';
import type { ReactElement } from 'react';
import { dataAttr } from '../../../internal/data-attr';
import { hasContent } from '../../../internal/has-content';
import { BanIcon, InboxIcon, PanelCollapseIcon, StatusIcon } from '../../../internal/icons';
import { Badge } from '../../badge/Badge';
import { IconButton } from '../../icon-button/IconButton';
import { Skeleton } from '../../skeleton/Skeleton';
import { sameKey } from '../kanban-move';
import type { BoardColumn } from '../kanban-structure';
import { countWords } from '../labels';
import type { KanbanLabels } from '../labels';
import type { KanbanKey, KanbanProps } from '../types';
import { useScrollEdges } from '../use-scroll-edges';
import { CardView } from './Card';

const SKELETONS = [0, 1, 2];

/** An open column: the head with its count, the cards, the footer. */
export function ColumnView({
  column,
  headingLevel,
  labels,
  locale,
  renderLink,
  helpId,
  moved,
  menu,
  onToggle,
}: {
  column: BoardColumn;
  headingLevel: 2 | 3 | 4 | 5 | 6;
  labels: KanbanLabels;
  locale: string;
  renderLink: KanbanProps['renderLink'];
  /** The id of the key help of a movable board; `undefined` on a read-only one. */
  helpId: string | undefined;
  /**
   * The card the board marks as just moved, if any: never a later card with the same value, and
   * still one that the app locked as it landed.
   */
  moved: { key: KanbanKey } | null;
  /** The card whose move menu is open, and the menu's id. */
  menu: { key: KanbanKey; id: string } | null;
  onToggle: (column: BoardColumn, next: boolean, pressed: HTMLElement) => void;
}): ReactElement {
  const id = useId();
  const titleId = `${id}-title`;
  const Heading = `h${headingLevel}` as 'h3';
  const { props } = column;
  const { visible, hidden, over } = countWords(labels, locale, column.count, column.limit);
  const empty = column.cards.length === 0 && !column.loading;
  const collapsible = props.collapsible === true;
  const hasActions = hasContent(props.actions) || collapsible;
  // The parts a drag shows (spec §3.4): drawn once, hidden, so the drag adds and takes out no node.
  const movable = helpId !== undefined;
  const bodyRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  // The fades at the ends of the body, and a stop for Tab on a body of plain cards that overflows.
  useScrollEdges(bodyRef, listRef, { axis: 'y', name: { 'aria-labelledby': titleId } });
  return (
    <section
      className={clsx('flg-kanban-column', 'flg-surface', props.className)}
      style={props.style}
      data-tone={column.tone}
      data-over-limit={dataAttr(over)}
      aria-labelledby={titleId}
    >
      <header className="flg-kanban-column-head">
        <div className="flg-kanban-column-row">
          <span className="flg-kanban-dot" aria-hidden="true" />
          <Heading className="flg-kanban-column-title" id={titleId}>
            {props.title}
          </Heading>
          <span className="flg-kanban-count">
            <span aria-hidden="true">
              {column.loading ? (
                <Skeleton shape="rect" width={18} height={12} />
              ) : over ? (
                <Badge variant="warning">
                  <StatusIcon status="warning" aria-hidden="true" />
                  {visible}
                </Badge>
              ) : (
                visible
              )}
            </span>
            <span className="flg-visually-hidden">{column.loading ? labels.loading : hidden}</span>
          </span>
          {hasActions ? (
            <div className="flg-kanban-column-actions">
              {props.actions}
              {collapsible ? (
                <IconButton
                  variant="ghost"
                  size="sm"
                  data-collapse=""
                  aria-label={labels.collapseColumn(column.name)}
                  onClick={(event) => onToggle(column, true, event.currentTarget)}
                >
                  <PanelCollapseIcon aria-hidden="true" />
                </IconButton>
              ) : null}
            </div>
          ) : null}
        </div>
        {hasContent(props.summary) ? (
          <div className="flg-kanban-column-summary">{props.summary}</div>
        ) : null}
      </header>
      <div ref={bodyRef} className="flg-kanban-column-body">
        {empty ? (
          <div className="flg-kanban-empty">
            <InboxIcon aria-hidden="true" />
            <span>{hasContent(props.empty) ? props.empty : labels.emptyColumn}</span>
          </div>
        ) : null}
        {/* Safari drops the list semantics of a list with `list-style: none`; the role says it
            again. */}
        {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
        <ol
          ref={listRef}
          className="flg-kanban-cards"
          role="list"
          aria-labelledby={titleId}
          aria-busy={column.loading ? 'true' : undefined}
          aria-hidden={empty ? 'true' : undefined}
        >
          {column.loading
            ? SKELETONS.map((n) => (
                <li key={n} className="flg-kanban-skeleton" aria-hidden="true">
                  <Skeleton shape="rect" width="72%" height={9} />
                  <Skeleton shape="rect" width="48%" height={9} />
                  <div>
                    <Skeleton shape="rect" width="40%" height={9} />
                    <Skeleton shape="circle" size={24} />
                  </div>
                </li>
              ))
            : column.cards.map((card) => (
                <CardView
                  key={card.reactKey}
                  card={card.props}
                  boardRenderLink={renderLink}
                  lockedLabel={labels.locked}
                  movable={card.movable}
                  helpId={helpId}
                  handleLabel={labels.moveCard(card.name)}
                  moved={moved !== null && !card.duplicate && sameKey(moved.key, card.key)}
                  menuControls={
                    menu !== null && card.movable && sameKey(menu.key, card.key)
                      ? menu.id
                      : undefined
                  }
                />
              ))}
          {/* Where a dragged card would land: placed and shown by the drag. */}
          {movable ? <li className="flg-kanban-slot" aria-hidden="true" /> : null}
        </ol>
      </div>
      {/* What a column that refuses a dragged card shows: the drag writes the reason. */}
      {movable ? (
        <div className="flg-kanban-refusal" aria-hidden="true">
          <span className="flg-kanban-refusal-label">
            <BanIcon width={14} height={14} />
          </span>
        </div>
      ) : null}
      {hasContent(props.footer) ? (
        <div className="flg-kanban-column-footer">{props.footer}</div>
      ) : null}
    </section>
  );
}
