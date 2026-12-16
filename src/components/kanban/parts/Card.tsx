import { clsx } from 'clsx';
import { memo, useId } from 'react';
import type { ReactElement } from 'react';
import { dataAttr } from '../../../internal/data-attr';
import { hasContent } from '../../../internal/has-content';
import { GripIcon, LockIcon } from '../../../internal/icons';
import type { KanbanCardLinkProps, KanbanCardProps, KanbanProps } from '../types';

/**
 * The props of a card's element: an app that keeps the element of an unchanged card keeps this
 * from rendering again (spec §3.12).
 */
export const CardView = memo(function CardView({
  card,
  boardRenderLink,
  lockedLabel,
  movable,
  helpId,
  handleLabel,
  moved,
  menuControls,
}: {
  card: KanbanCardProps;
  boardRenderLink: KanbanProps['renderLink'];
  lockedLabel: string;
  /** Gets a handle: the board is movable and this card can be moved. */
  movable: boolean;
  /** The id of the board's hidden key help; set on every card of a movable board. */
  helpId: string | undefined;
  /** The name of the handle ("Move Gia hạn"); a string, so an inline `labels` renders nothing. */
  handleLabel: string;
  /** The keys or the menu just moved this card here: it is marked for a second (spec §3.7). */
  moved: boolean;
  /** The id of the board's move menu while it is open for this card. */
  menuControls: string | undefined;
}): ReactElement {
  const id = useId();
  const titleId = `${id}-title`;
  const lockId = `${id}-locked`;
  const locked = card.locked === true;
  const current = card.current === true;
  const { href } = card;
  const isLink = typeof href === 'string';
  const isButton = !isLink && typeof card.onSelect === 'function';
  // A locked card says so; a card that moves says how (a locked one never moves).
  const describedBy = locked ? lockId : movable ? helpId : undefined;
  const onMovableBoard = helpId !== undefined;
  const currentMark = current ? ('true' as const) : undefined;

  let title: ReactElement;
  if (typeof href === 'string') {
    const props: KanbanCardLinkProps = {
      href,
      className: 'flg-kanban-card-title',
      id: titleId,
      children: card.title,
    };
    if (current) props['aria-current'] = 'true';
    if (describedBy !== undefined) props['aria-describedby'] = describedBy;
    // A link dragged by the browser would fight the move (spec §3.4).
    if (onMovableBoard) props.draggable = false;
    const render = card.renderLink ?? boardRenderLink;
    title = render ? render(props) : <a {...props}>{card.title}</a>;
  } else if (isButton) {
    title = (
      <button
        type="button"
        className="flg-kanban-card-title"
        id={titleId}
        aria-current={currentMark}
        aria-describedby={describedBy}
        onClick={card.onSelect}
      >
        {card.title}
      </button>
    );
  } else {
    title = (
      <span className="flg-kanban-card-title" id={titleId}>
        {card.title}
      </span>
    );
  }

  const hasDescription = hasContent(card.description);
  const hasBadge = hasContent(card.badge);
  const hasMeta = hasContent(card.meta);
  const hasEnd = hasContent(card.end);
  const pressable = isLink || isButton;
  // A plain card of a movable board is its own point for Tab (spec §1).
  const ownStop = onMovableBoard && !pressable;
  return (
    <li
      className={clsx('flg-kanban-card', card.className)}
      style={card.style}
      data-interactive={dataAttr(pressable)}
      data-current={dataAttr(current)}
      data-locked={dataAttr(locked)}
      data-movable={dataAttr(movable)}
      data-moved={dataAttr(moved)}
      // The card is the focus point of a plain card of a movable board (spec §1).
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={ownStop ? 0 : undefined}
      aria-labelledby={ownStop ? titleId : undefined}
      aria-describedby={ownStop ? describedBy : undefined}
      aria-current={pressable ? undefined : currentMark}
    >
      <div className="flg-kanban-card-head">
        {title}
        {locked ? (
          <span className="flg-kanban-card-lock">
            <LockIcon aria-hidden="true" />
            <span className="flg-visually-hidden" id={lockId}>
              {lockedLabel}
            </span>
          </span>
        ) : null}
      </div>
      {hasDescription || hasBadge ? (
        <div className="flg-kanban-card-sub">
          {hasDescription ? (
            <span className="flg-kanban-card-description">{card.description}</span>
          ) : null}
          {hasBadge ? <span className="flg-kanban-card-badge">{card.badge}</span> : null}
        </div>
      ) : null}
      {hasMeta || hasEnd ? (
        <div className="flg-kanban-card-meta">
          {card.meta}
          {hasEnd ? <span className="flg-kanban-card-end">{card.end}</span> : null}
        </div>
      ) : null}
      {hasContent(card.children) ? (
        <div className="flg-kanban-card-content">{card.children}</div>
      ) : null}
      {movable ? (
        <button
          type="button"
          className="flg-kanban-handle"
          tabIndex={-1}
          aria-haspopup="menu"
          aria-expanded={menuControls === undefined ? 'false' : 'true'}
          aria-controls={menuControls}
          aria-label={handleLabel}
        >
          <GripIcon aria-hidden="true" width={8} height={14} />
        </button>
      ) : null}
    </li>
  );
});
