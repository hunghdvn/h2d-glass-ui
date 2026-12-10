'use client';

import { clsx } from 'clsx';
import { createContext, forwardRef, useContext, useEffect, useId, useMemo } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { dataAttr } from '../../internal/data-attr';
import { hasContent } from '../../internal/has-content';
import { devWarn } from '../../internal/warn';
import { withDefaults } from '../../internal/with-defaults';

export type DescriptionListVariant = 'divided' | 'inset';

/** The words a DescriptionList says; translate them here. */
export interface DescriptionListLabels {
  /** What an empty value shows. Default "—". */
  empty: string;
}

export type DescriptionListProps = HTMLAttributes<HTMLDListElement> & {
  variant?: DescriptionListVariant;
  /** The label at the start of the row, or above the value. */
  layout?: 'horizontal' | 'vertical';
  /** Falls back to one column when the list is narrower than 480px. */
  columns?: 1 | 2 | 3;
  size?: 'sm' | 'md';
  labels?: Partial<DescriptionListLabels>;
};

export type DescriptionItemProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  label: ReactNode;
  /** The value. When it is empty the item shows `labels.empty`. */
  children?: ReactNode;
  /** Takes the whole row (an address, a note). */
  span?: boolean;
};

const DEFAULT_LABELS: DescriptionListLabels = { empty: '—' };

const ListContext = createContext<{ labels: DescriptionListLabels } | null>(null);
const ItemContext = createContext<{ labelId: string; empty: string } | null>(null);

/**
 * What an item hands down: the id of its `<dt>`, so an editor in the value can take its name from
 * it, and the words for an empty value. `null` outside a DescriptionItem.
 */
export function useDescriptionItem(): { labelId: string; empty: string } | null {
  return useContext(ItemContext);
}

/**
 * The key-value block of a record page: a real `<dl>` whose pairs are wrapped in a `<div>`, so a
 * grid places a pair and not each `<dt>` and `<dd>`.
 */
export const DescriptionList = forwardRef<HTMLDListElement, DescriptionListProps>(
  function DescriptionList(
    {
      variant: variantProp = 'divided',
      layout: layoutProp = 'horizontal',
      columns: columnsProp = 1,
      size: sizeProp = 'md',
      labels,
      className,
      children,
      ...props
    },
    ref,
  ) {
    const variant = variantProp === 'divided' || variantProp === 'inset' ? variantProp : 'divided';
    if (variant !== variantProp) {
      devWarn("<DescriptionList> variant is 'divided' or 'inset'; 'divided' is used.");
    }
    const layout =
      layoutProp === 'horizontal' || layoutProp === 'vertical' ? layoutProp : 'horizontal';
    if (layout !== layoutProp) {
      devWarn("<DescriptionList> layout is 'horizontal' or 'vertical'; 'horizontal' is used.");
    }
    const columns = columnsProp === 1 || columnsProp === 2 || columnsProp === 3 ? columnsProp : 1;
    if (columns !== columnsProp) devWarn('<DescriptionList> columns is 1, 2 or 3; 1 is used.');
    const size = sizeProp === 'sm' || sizeProp === 'md' ? sizeProp : 'md';
    if (size !== sizeProp) devWarn("<DescriptionList> size is 'sm' or 'md'; 'md' is used.");
    const words = withDefaults(DEFAULT_LABELS, labels);
    const listValue = useMemo(() => ({ labels: { empty: words.empty } }), [words.empty]);

    return (
      <ListContext.Provider value={listValue}>
        <dl
          ref={ref}
          className={clsx('flg-description-list', className)}
          data-variant={variant}
          data-layout={layout}
          data-columns={columns}
          data-size={size}
          {...props}
        >
          {children}
        </dl>
      </ListContext.Provider>
    );
  },
);

/** One pair of a DescriptionList: a label and its value. */
export const DescriptionItem = forwardRef<HTMLDivElement, DescriptionItemProps>(
  function DescriptionItem({ label, children, span, className, ...props }, ref) {
    const list = useContext(ListContext);
    const labelId = useId();
    const inList = list !== null;
    useEffect(() => {
      if (!inList) {
        devWarn(
          '<DescriptionItem> must be inside a DescriptionList: a <dt> outside a <dl> is not valid HTML.',
        );
      }
    }, [inList]);
    const empty = (list?.labels ?? DEFAULT_LABELS).empty;
    const itemValue = useMemo(() => ({ labelId, empty }), [labelId, empty]);

    return (
      <div
        ref={ref}
        className={clsx('flg-description-item', className)}
        data-span={dataAttr(span === true)}
        {...props}
      >
        <dt className="flg-description-label" id={labelId}>
          {label}
        </dt>
        <dd className="flg-description-value">
          <ItemContext.Provider value={itemValue}>
            {hasContent(children) ? (
              children
            ) : (
              <span className="flg-description-empty">{empty}</span>
            )}
          </ItemContext.Provider>
        </dd>
      </div>
    );
  },
);
