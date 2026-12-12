import type {
  AnchorHTMLAttributes,
  CSSProperties,
  HTMLAttributes,
  MouseEvent,
  ReactElement,
  ReactNode,
} from 'react';
import type { KanbanLabels } from './labels';

export type KanbanKey = string | number;
export type KanbanTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

/** What the library puts on the `<a>` of a card with `href`; `renderLink` passes all of it on. */
export type KanbanCardLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  className: string;
  children: ReactNode;
};

export interface KanbanProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The `KanbanColumn` elements. */
  children?: ReactNode;
  /** The width of a column from 600px up (a number is pixels). 300 by default. */
  columnWidth?: number | string;
  /** The heading level of the column names. 3 by default. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** The link of the cards that have an `href` but no `renderLink` of their own. */
  renderLink?: (props: KanbanCardLinkProps) => ReactElement;
  /** `'en-US'` by default. */
  locale?: string;
  labels?: Partial<KanbanLabels>;
}

export interface KanbanColumnProps {
  value: KanbanKey;
  /** The name of the column; text where possible (otherwise give `textValue`). */
  title: ReactNode;
  textValue?: string;
  /** The colour of the dot. `'neutral'` by default. */
  tone?: KanbanTone;
  /** The number of cards by the app's count (a paged column). Default: the `KanbanCard`s given. */
  count?: number;
  /** The line under the name (a total of money...). */
  summary?: ReactNode;
  /** The limit on the number of cards: going over warns, it does not block. */
  limit?: number;
  /** The app's buttons at the head of the column, before the collapse button. */
  actions?: ReactNode;
  /** The app's button under the list ("Add deal", "Show more"). */
  footer?: ReactNode;
  /** The text of an empty column. `labels.emptyColumn` by default. */
  empty?: ReactNode;
  /** Loading: a Skeleton takes the place of the cards and their count. `false` by default. */
  loading?: boolean;
  /** Has a collapse button. `false` by default. */
  collapsible?: boolean;
  collapsed?: boolean;
  /** `false` by default. */
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** The `KanbanCard` elements. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export interface KanbanCardProps {
  value: KanbanKey;
  /**
   * The title, one line; a link or a button when there is `href` or `onSelect`. Text where
   * possible (otherwise give `textValue`).
   */
  title: ReactNode;
  textValue?: string;
  /** The line under the title, one line, cut with an ellipsis when long (company, source...). */
  description?: ReactNode;
  /** At the end of the description line, does not shrink (a "High priority" Badge). */
  badge?: ReactNode;
  /** The meta row (an amount, a date, a status, a Rating). */
  meta?: ReactNode;
  /** At the end of the meta row (an Avatar). */
  end?: ReactNode;
  /** Extra content, under the meta row. */
  children?: ReactNode;
  href?: string;
  renderLink?: (props: KanbanCardLinkProps) => ReactElement;
  /** The title is a button. Ignored when there is `href`. */
  onSelect?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** The card that is open (a Drawer beside the board). `false` by default. */
  current?: boolean;
  /** Cannot be moved (signed off...). `false` by default. */
  locked?: boolean;
  className?: string;
  style?: CSSProperties;
}
