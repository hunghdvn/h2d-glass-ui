import { clsx } from 'clsx';
import { useId } from 'react';
import type { ReactElement } from 'react';
import { dataAttr } from '../../../internal/data-attr';
import { PanelExpandIcon } from '../../../internal/icons';
import { numberFormat } from '../../../internal/intl';
import { Skeleton } from '../../skeleton/Skeleton';
import type { BoardColumn } from '../kanban-structure';
import { countWords } from '../labels';
import type { KanbanLabels } from '../labels';

/** A collapsed column: a strip with one button that opens it. */
export function StripView({
  column,
  headingLevel,
  labels,
  locale,
  movable,
  onToggle,
}: {
  column: BoardColumn;
  headingLevel: 2 | 3 | 4 | 5 | 6;
  labels: KanbanLabels;
  locale: string;
  /** The board moves cards: the strip has the slot a drag shows on it. */
  movable: boolean;
  onToggle: (column: BoardColumn, next: boolean, pressed: HTMLElement) => void;
}): ReactElement {
  const id = `${useId()}-strip`;
  const Heading = `h${headingLevel}` as 'h3';
  const text = numberFormat(locale).format(column.count);
  const words = column.loading ? labels.loading : labels.cardCount(column.count, text);
  const { over } = countWords(labels, locale, column.count, column.limit);
  return (
    <section
      className={clsx(
        'flg-kanban-column',
        'flg-kanban-strip',
        'flg-surface',
        column.props.className,
      )}
      style={column.props.style}
      data-collapsed=""
      data-tone={column.tone}
      data-over-limit={dataAttr(over)}
      aria-labelledby={id}
    >
      <Heading className="flg-kanban-strip-heading">
        <button
          type="button"
          id={id}
          className="flg-kanban-strip-button"
          aria-expanded="false"
          aria-label={labels.collapsedColumn(column.name, words)}
          onClick={(event) => onToggle(column, false, event.currentTarget)}
        >
          {/* Shown while a dragged card would land on the strip (spec §4.3). */}
          {movable ? <span className="flg-kanban-strip-slot" aria-hidden="true" /> : null}
          <PanelExpandIcon aria-hidden="true" />
          <span className="flg-kanban-dot" aria-hidden="true" />
          <span className="flg-kanban-strip-count" aria-hidden="true">
            {column.loading ? <Skeleton shape="rect" width={12} height={18} /> : text}
          </span>
          <span className="flg-kanban-strip-name" aria-hidden="true">
            {column.name}
          </span>
        </button>
      </Heading>
    </section>
  );
}
