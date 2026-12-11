import { clsx } from 'clsx';
import type { ReactElement } from 'react';
import type { BoardCard } from '../kanban-structure';
import type { KanbanProps } from '../types';

/** The card of a column. Task 5 completes it; for now the title only. */
export function CardView({
  card,
}: {
  card: BoardCard;
  renderLink: KanbanProps['renderLink'];
}): ReactElement {
  const { props } = card;
  return (
    <li className={clsx('flg-kanban-card', props.className)} style={props.style}>
      <div className="flg-kanban-card-head">
        <span className="flg-kanban-card-title">{props.title}</span>
      </div>
    </li>
  );
}
