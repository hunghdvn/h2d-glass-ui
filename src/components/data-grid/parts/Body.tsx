import { useCallback, useContext, useMemo, useRef } from 'react';
import type { ReactElement, RefObject } from 'react';
import { ListMotion } from '../../../internal/list-motion';
import { play } from '../../../internal/motion';
import { useIsoLayoutEffect } from '../../../internal/use-iso-layout-effect';
import { useWriteOnCommit } from '../../../internal/use-write-on-commit';
import { EditContext, EditMarksContext, EditViewContext } from '../edit-context';
import type { FlatRow } from '../engine/flatten';
import {
  ActiveContext,
  RowsContext,
  SelectionViewContext,
  VirtualContext,
  useGridContext,
} from '../grid-context';
import { firstRowIndex, headRowCount } from '../grid-dom';
import { useDetailIds } from '../hooks/use-detail-ids';
import { useDraggedRow } from '../hooks/use-drag-view';
import { useRowMotion } from '../hooks/use-row-motion';
import { useVirtualRows } from '../hooks/use-virtual-rows';
import type { DataGridKey } from '../types';
import { DataRow } from './DataRow';
import { DetailRow } from './DetailRow';
import { EditForm } from './EditForm';
import { EmptyRow } from './EmptyRow';
import { GroupRow } from './GroupRow';
import { SkeletonRows } from './SkeletonRows';

/** How many details that are opened together slide in, at most: the rest are there at once. */
const SLIDING = 8;

/**
 * The details that this commit has opened slide into their places (spec phase 10 §3.8). One that
 * comes with its row (the first commit, another page, a filter taken off) has been open all along.
 */
function useDetailMotion(
  bodyRef: RefObject<HTMLTableSectionElement | null>,
  rows: readonly FlatRow<unknown>[],
  expandedRows: readonly DataGridKey[],
  detailId: (key: DataGridKey) => string,
): void {
  const last = useRef<readonly DataGridKey[] | null>(null);
  useIsoLayoutEffect(() => {
    const before = last.current;
    last.current = expandedRows;
    if (before === null || before === expandedRows) return;
    const known = new Set(before);
    const added = new Set(expandedRows.filter((key) => !known.has(key)));
    if (added.size === 0) return;
    let left = SLIDING;
    for (const flat of rows) {
      if (left === 0) return;
      if (flat.kind !== 'detail' || !added.has(flat.key)) continue;
      left -= 1;
      const content = bodyRef.current?.querySelector(
        `[id="${detailId(flat.key)}"] .flg-data-grid-detail-content`,
      );
      if (!content) continue;
      const motion = play(
        content,
        [{ opacity: 0, translate: '0 calc(-1 * var(--flg-motion-shift))' }, { translate: '0 0' }],
        { easing: 'spring' },
      );
      // Reduced motion, or an engine that cannot: the same for every one of them.
      if (!motion) return;
    }
  }, [bodyRef, rows, expandedRows, detailId]);
  // An `<Activity>` that shows the grid again opens nothing.
  useIsoLayoutEffect(
    () => () => {
      last.current = null;
    },
    [],
  );
}

/**
 * The rows. A stripe is on the even rows of the list and not on the even children of the `<tbody>`,
 * so it stays with its row when rows come and go at the top of a window. What a row needs of the
 * active cell is passed as a prop, so that the cell moving draws only the rows it leaves and enters.
 *
 * A virtual grid draws the parts of its window: the rows, and between them the spacers, empty
 * boxes as tall as the rows they stand for. A spacer is not a data row, and is hidden from what reads
 * the page. The rows keep their keys when a spacer comes or goes, so a row with the focus is not
 * made again (which would drop the focus), and a spacer's key cannot be a row's. The window is the
 * body's own state (`useVirtualRows`): a frame of a scroll draws the body and the rows that come,
 * and nothing above it. The row of the active cell and the row the keyboard holds are kept in it;
 * the grid scrolls it through `link.scrollToIndex`, and hears from `link.drawn` that it moved.
 *
 * With no row there is no data to draw: the skeleton rows of a grid that loads, or the one row of
 * an empty grid, which say so in the place of the rows, or hold what `empty` draws.
 *
 * One `ListMotion` is around the body whatever stands in it, so that a grid that loads keeps its
 * body.
 */
export function Body() {
  const { variant, layoutColumns, filler, virtual, filterRow, rowReorder, grouped } =
    useGridContext();
  const draggedRow = useDraggedRow(rowReorder?.view);
  const { rows, page, rowReactKeys, expandedRows, placeholder, emptyContent } =
    useContext(RowsContext);
  const { chosen } = useContext(SelectionViewContext);
  const active = useContext(ActiveContext);
  const edited = useContext(EditViewContext);
  // The popup edits in a Dialog: the row it is about stays a row at rest.
  const inDialog = useContext(EditContext)?.mode === 'popup';
  const marks = useContext(EditMarksContext);
  const windowOf = useContext(VirtualContext);
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const detailId = useDetailIds();
  useDetailMotion(bodyRef, rows, expandedRows, detailId);
  // Whether a row is a group row, for the offsets of the window: new with the list, as the rows are.
  const isGroup = useCallback((index: number) => rows[index]?.kind === 'group', [rows]);
  // The row being edited stays drawn, as the one that has the keyboard does: an editor never unmounts under a
  // scroll.
  const editedRow = useMemo(() => {
    if (edited === null || windowOf === null) return undefined;
    const at = rows.findIndex(
      (flat) => (flat.kind === 'data' || flat.kind === 'form') && Object.is(flat.key, edited.key),
    );
    return at < 0 ? undefined : at;
  }, [edited, windowOf, rows]);
  // The form row is the one that is measured: where it stands in the list, while one is open.
  const formRow = useMemo(
    () =>
      editedRow !== undefined && rows[editedRow]?.kind === 'form'
        ? { index: editedRow, key: rows[editedRow].key }
        : undefined,
    [editedRow, rows],
  );
  const windowRows = useVirtualRows({
    enabled: windowOf !== null,
    bodyRef,
    count: rows.length,
    rowHeight: windowOf?.rowHeight ?? 0,
    groupRowHeight: windowOf?.groupRowHeight ?? 0,
    isGroup,
    formRow,
    estimate: windowOf?.estimate ?? 0,
    keep: active && active.row >= 0 ? active.row : undefined,
    editedRow,
    hold: windowOf?.held,
    firstRows: windowOf?.firstRows ?? 0,
  });
  const link = windowOf?.link;
  useWriteOnCommit(() => {
    if (link) link.current.scrollToIndex = windowRows.scrollToIndex;
  });
  useIsoLayoutEffect(() => {
    link?.current.drawn();
  }, [windowRows.parts, link]);
  const parts = windowOf ? windowRows.parts : null;

  const motion = useRowMotion({
    bodyRef,
    rows,
    view: parts === null && placeholder === null ? [page, ...grouped].join() : null,
    isLoading: placeholder === 'skeleton',
  });

  // The stripe of `striped` is on every other data row: a group row never shifts it, so each data row
  // knows its place among the data rows of the list. Without a group row this is its index.
  const stripes = useMemo(() => {
    if (variant !== 'striped') return null;
    let count = 0;
    return rows.map((flat) => (flat.kind === 'data' ? count++ % 2 === 0 : false));
  }, [variant, rows]);

  const row = (index: number): ReactElement | null => {
    const flat = rows[index]!;
    const ariaRowIndex = virtual ? index + firstRowIndex(headRowCount(filterRow)) : undefined;
    if (flat.kind === 'group') {
      return (
        <GroupRow
          key={rowReactKeys[index]}
          flat={flat}
          active={active?.row === index}
          ariaRowIndex={ariaRowIndex}
        />
      );
    }
    if (flat.kind === 'detail') {
      return (
        <DetailRow
          key={rowReactKeys[index]}
          flat={flat}
          id={detailId(flat.key)}
          active={active?.row === index}
          ariaRowIndex={ariaRowIndex}
        />
      );
    }
    // The form of the row being edited stands in the place of its row.
    if (flat.kind === 'form') {
      return edited === null ? null : (
        <EditForm
          key={rowReactKeys[index]}
          flat={flat}
          active={active?.row === index}
          ariaRowIndex={ariaRowIndex}
          editing={edited}
        />
      );
    }
    // A row has its detail open when the row after it is its detail row: the list says it, and a key in
    // `expandedRows` that has no detail (or no row) is not open.
    const next = rows[index + 1];
    const open = next?.kind === 'detail' && next.key === flat.key;
    return (
      <DataRow
        key={rowReactKeys[index]}
        flat={flat}
        stripe={stripes?.[index] === true}
        selected={chosen.has(flat.key)}
        expanded={open}
        detailId={open ? detailId(flat.key) : undefined}
        dragged={draggedRow !== null && Object.is(draggedRow, flat.key)}
        activeColumn={active?.row === index ? active.column : -1}
        ariaRowIndex={ariaRowIndex}
        editing={edited !== null && !inDialog && Object.is(edited.key, flat.key) ? edited : null}
        marks={marks.get(flat.key)}
      />
    );
  };

  const children: (ReactElement | null)[] = [];
  if (placeholder !== null) {
    children.push(
      placeholder === 'skeleton' ? (
        <SkeletonRows key={placeholder} />
      ) : (
        <EmptyRow key={placeholder} content={emptyContent} />
      ),
    );
  } else if (parts === null) {
    for (let index = 0; index < rows.length; index++) children.push(row(index));
  } else {
    parts.forEach((part, at) => {
      if (part.kind === 'spacer') {
        children.push(
          <tr key={`\u0000spacer-${at}`} className="flg-data-grid-spacer" aria-hidden="true">
            <td colSpan={layoutColumns.length + (filler ? 1 : 0)} style={{ height: part.height }} />
          </tr>,
        );
      } else {
        for (let index = part.start; index < part.end; index++) children.push(row(index));
      }
    });
  }
  return (
    <ListMotion {...motion}>
      <tbody ref={bodyRef} className="flg-table-body">
        {children}
      </tbody>
    </ListMotion>
  );
}
