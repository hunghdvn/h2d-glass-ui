import { clsx } from 'clsx';
import { memo, useId } from 'react';
import type { ReactElement } from 'react';
import { dataAttr } from '../../../internal/data-attr';
import { hasContent } from '../../../internal/has-content';
import { LockIcon } from '../../../internal/icons';
import type { KanbanCardLinkProps, KanbanCardProps, KanbanProps } from '../types';

/**
 * The props of a card's element: an app that keeps the element of an unchanged card keeps this
 * from rendering again (spec §3.12).
 */
export const CardView = memo(function CardView({
  card,
  boardRenderLink,
  lockedLabel,
}: {
  card: KanbanCardProps;
  boardRenderLink: KanbanProps['renderLink'];
  lockedLabel: string;
}): ReactElement {
  const id = useId();
  const titleId = `${id}-title`;
  const lockId = `${id}-locked`;
  const locked = card.locked === true;
  const current = card.current === true;
  const isLink = typeof card.href === 'string';
  const isButton = !isLink && typeof card.onSelect === 'function';
  const describedBy = locked ? lockId : undefined;
  const currentMark = current ? ('true' as const) : undefined;

  let title: ReactElement;
  if (isLink) {
    const props: KanbanCardLinkProps = {
      href: card.href as string,
      className: 'flg-kanban-card-title',
      id: titleId,
      children: card.title,
    };
    if (current) props['aria-current'] = 'true';
    if (locked) props['aria-describedby'] = lockId;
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
  return (
    <li
      className={clsx('flg-kanban-card', card.className)}
      style={card.style}
      data-interactive={dataAttr(pressable)}
      data-current={dataAttr(current)}
      data-locked={dataAttr(locked)}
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
    </li>
  );
});
