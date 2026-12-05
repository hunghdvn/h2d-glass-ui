import type { ReactNode } from 'react';
import { hasContent } from '../../internal/has-content';
import { devWarn } from '../../internal/warn';
import type { DataGridEmptyReason, DataGridProps } from './types';

/**
 * What an empty grid draws for `reason` out of `empty` (spec phase 8 §6.3): the node, or what the
 * function gives for the reason and `clear`. `undefined` is the grid's own cell for that reason: no
 * `empty`, a node or a return with nothing in it (`hasContent`: null, undefined, a boolean, '', an
 * empty array), and a function that throws, which warns once.
 */
export function emptyContentOf(
  empty: DataGridProps<unknown>['empty'],
  reason: DataGridEmptyReason,
  clear: () => void,
): ReactNode | undefined {
  if (empty === undefined) return undefined;
  let content: ReactNode;
  if (typeof empty === 'function') {
    try {
      content = empty(reason, clear);
    } catch {
      devWarn('<DataGrid> empty threw; the default empty cell is shown.');
      return undefined;
    }
  } else {
    content = empty;
  }
  return hasContent(content) ? content : undefined;
}
