import { createContext, useContext } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import type { ResolvedColumn } from './engine/columns';
import type { PinPlace } from './engine/layout';
import type { FlatRow } from './engine/flatten';
import type { TextReader } from './engine/filter';
import type { ScopeState } from './engine/selection';
import type { RowsView } from './engine/pipeline';
import type { ResolvedSummaryItem } from './engine/summary';
import type { ControlLabels } from './labels';
import type { ColumnMenuControl } from './hooks/use-column-menu';
import type { DragViewStore } from './hooks/use-drag-view';
import type { RowMenuControl } from './hooks/use-row-menu';
import type { ActivePlace } from './hooks/grid-place';
import type { SelectionActions, SelectionView } from './hooks/use-selection';
import type {
  DataGridKey,
  DataGridLabels,
  DataGridSelectAllMode,
  DataGridSelectionMode,
  DataGridSortDirection,
} from './types';
import type { DateRangePreset } from '../date-range-picker/presets';
import type { TableVariant } from '../table/Table';

/** What the rows need to draw their details and open them: the functions `renderDetail` and `rowHasDetail` give. */
export interface DetailsView<TRow = unknown> {
  /** Whether the row has a detail (`rowHasDetail`, else every row has one). */
  has: (row: TRow) => boolean;
  /** What the detail row of a row holds (`renderDetail`). */
  render: (row: TRow) => ReactNode;
  /** Opens the detail of the row with this key, or closes it; the same function for as long as the grid lives. */
  toggle: (key: DataGridKey) => void;
}

/**
 * What the parts of one grid share. Internal: nothing of it is exported. It holds no row of the
 * list (`RowsContext`), so a new `data` does not change it (unless it changes which time columns hold
 * seconds), and a row whose own props are the same does not draw again.
 */
export interface GridContextValue<TRow = unknown> {
  /** The columns of the keyboard, the column of boxes first when there is one; no indent column. */
  columns: readonly ResolvedColumn<TRow>[];
  /**
   * Every column the rows draw a cell for, in order: the column of boxes, one indent column for each
   * level of the grouping, then the shown data columns. The rows, the titles and the filter row map
   * these; `layoutPins` and `fillerAt` below say where each sticks and where the filler goes among them.
   */
  layoutColumns: readonly ResolvedColumn<TRow>[];
  /** Every resolved column, shown or not: a group row reads the caption and the search of its column. */
  resolved: readonly ResolvedColumn<TRow>[];
  /** What a group row does: a press on it opens or closes the group. The same function for as long as the grid lives. */
  groups: { toggle: (key: string) => void };
  /**
   * Whether the rows end in a cell of the filler column: every column has a width, and the frame
   * has not been measured or has room enough beyond them for it (`useColumnWidths`).
   */
  filler: boolean;
  /** Where the filler column goes among `layoutColumns`: before the right zone, else at the end. */
  fillerAt: number;
  /**
   * Where each of `columns` sticks: the side, whether it is next to the middle, and the style that
   * sticks it; `undefined` for a column in the middle. A change of a pin draws the rows once, which it
   * must: their cells change. A width is not here (it is the table's).
   */
  pins: readonly (PinPlace | undefined)[];
  /** The same for each of `layoutColumns`: what the cells of the rows are given. */
  layoutPins: readonly (PinPlace | undefined)[];
  labels: DataGridLabels;
  /** The words of `labels.controls` in the shape each control takes (`DatePicker`, `NumberInput`, `Combobox`, `SearchField`). */
  controlLabels: ControlLabels;
  variant: TableVariant;
  /** The grid's `locale`: the filter row reads and writes its numbers and days by it. */
  locale: string;
  /**
   * The day the weeks of every calendar of the grid start on (the editors', the filter cells'): the grid's
   * `weekStartsOn`, checked, so 0 when it is no whole number from 0 to 6.
   */
  weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Whether the heading has a filter row under the titles: its rows count on from two heading rows. */
  filterRow: boolean;
  /**
   * The presets of a range of days in the filter row (`filterRow.datePresets`, checked): the nine of
   * `dateRangePresets()` when left out or not usable, none for `false`, else the app's list.
   */
  datePresets: readonly DateRangePreset[];
  /**
   * The ids of the time columns that hold seconds (`secondsColumns`: a value in `data` is written with them):
   * their filter cell, the two ends of their `between` and their editor read and write seconds. The same list
   * while it names the same columns, so a new `data` changes this context only when it changes them.
   */
  secondsColumns: readonly string[];
  /** Whether the titles have a funnel (`headerFilter`), for the columns that allow one. */
  headerFilter: boolean;
  /** Whether the grid is virtual: its rows say their place in the list with `aria-rowindex`. */
  virtual: boolean;
  /** How many skeleton rows are drawn: as many as a page holds, and at most 20. */
  skeletonRows: number;
  /** The text of a cell, written once for a row and a column. */
  textOf: (row: TRow, column: ResolvedColumn<TRow>) => string;
  rowClassName: ((row: TRow) => string | undefined) | undefined;
  /** The columns that are sorted: the direction and the level of each (from 1), and how many. */
  sorting: {
    levels: ReadonlyMap<string, { direction: DataGridSortDirection; level: number }>;
    count: number;
  };
  /** A press on the title of a column that sorts; `additive` is a press that adds a level. */
  onSortPress: (columnId: string, additive: boolean) => void;
  /**
   * What a row and the title do about choosing. It holds no chosen key, so a choice does not change it
   * and does not draw the rows again; what is chosen is in `SelectionViewContext`.
   */
  selection: {
    mode: DataGridSelectionMode;
    allMode: DataGridSelectAllMode;
    /** Whether a press on a row chooses it. */
    onRowClick: boolean;
    /**
     * Whether a double press on a row activates it (`onRowActivate`): then the second click of the
     * pair is part of that, and not a press that chooses.
     */
    activates: boolean;
    actions: SelectionActions;
  };
  /** The fields the grid groups by, in order: the item of the column menu of a grouped column is turned off. */
  grouped: readonly string[];
  /**
   * Whether the grid draws the group panel: the title of a column that allows grouping then starts a
   * drag for it, even when the column cannot be reordered.
   */
  groupPanel: boolean;
  /**
   * The group totals by the id of the column they stand under, in the order of the items: only the columns
   * that have one. The same map for as long as the `summary` prop says the same, so a group row draws again
   * only when its totals do.
   */
  groupTotals: ReadonlyMap<string, readonly ResolvedSummaryItem<TRow>[]>;
  /** The reader of texts a total is written with: a least or greatest is the text of the row that holds it. */
  summaryReader: TextReader<TRow>;
  /**
   * What the details of the rows are: whether a row has one, what it holds and how a press opens or closes
   * it; `null` when the grid has no `renderDetail`. Read by every row, so it is the same object while
   * those functions are the same.
   */
  details: DetailsView<TRow> | null;
  /**
   * What the handles of the rows need (`rowReorder`); `null` when the grid has none. `off` is whether the grid
   * sorts or groups now, which turns the handles off. Every function is the same for as long as the grid
   * lives, so a drag or the menu opening changes nothing the rows read; the store of the drag is read by the
   * body for the one change at its start and its end (the source row is dimmed).
   */
  rowReorder: {
    off: boolean;
    /** The press on the handle of a row that may become a drag. */
    onPointerDown: (event: PointerEvent<HTMLElement>, key: DataGridKey) => void;
    menu: RowMenuControl;
    /** The id of the menu's element, which an open handle points at. */
    contentId: string;
    view: DragViewStore;
  } | null;
  /** The column whose text names a row (the row header), for the name of its box. */
  rowHeader: ResolvedColumn<TRow> | undefined;
  /**
   * What the handle of a title does about resizing: the press that may become a drag, and the double
   * press that fits the column. Two functions that are the same for as long as the grid lives, so a
   * resize does not change this context and draws no row.
   */
  resize: {
    onPointerDown: (event: PointerEvent<HTMLElement>, columnId: string) => void;
    onDoubleClick: (columnId: string) => void;
  };
  /**
   * What a title does about being dragged to another place: the press that may become a drag. The same
   * function for as long as the grid lives.
   */
  reorder: {
    onPointerDown: (event: PointerEvent<HTMLElement>, columnId: string) => void;
  };
  /**
   * The one menu of the columns (spec phase 6 §6.3): its state, which only the buttons of the titles and
   * the menu read, the functions that open and close it, which are the same for as long as the grid
   * lives, and whether the last data column shown is not the only one (the one that is cannot be hidden,
   * so the menus that had only "Hide" have none).
   */
  menu: Pick<ColumnMenuControl, 'store' | 'open' | 'close' | 'onPointerDown' | 'onContextMenu'> & {
    /** The id of the menu's element, which the open button points at. */
    contentId: string;
    hideable: boolean;
    /** Whether the menu offers "Group by this column": the tray is drawn, which is not in server mode. */
    groupable: boolean;
  };
  /**
   * The id of the column that is being dragged, dimmed in the heading and in every row; `null` when no
   * drag is in flight. It changes twice in a drag, at its start and at its end, and nothing the rows
   * read changes in between: they draw at those two moments and not for a move of the pointer.
   */
  dragSource: string | null;
}

/**
 * The rows the body draws. Apart from the rest, as a new `data` changes it: only the body reads it,
 * and passes each row its own row, which stays the same object when the row did not change.
 */
export interface RowsContextValue<TRow = unknown> {
  /**
   * The rows of the list, in order: the page, or in a virtual grid every row, of which only the
   * window (`VirtualContext`) is drawn.
   */
  rows: readonly FlatRow<TRow>[];
  /** What they are asked for with: the rows of another view come at once, and none slides. */
  view: RowsView | null;
  /** A unique React key for each of `rows`, in the same order. */
  rowReactKeys: readonly string[];
  /** The keys whose detail is open, on every page: it tells a detail that has just been opened. */
  expandedRows: readonly DataGridKey[];
  /**
   * What stands in the place of the rows when there are none: skeleton rows while the grid loads, the
   * words of an empty grid when it does not, `null` when there are rows.
   */
  placeholder: 'skeleton' | 'empty' | null;
  /**
   * What `empty` draws in the place of the words of an empty grid, for the reason it is empty;
   * `undefined` when the grid draws its own cell (no `empty`, nothing for that reason, or rows).
   */
  emptyContent: ReactNode | undefined;
}

export const RowsContext = createContext<RowsContextValue>({
  rows: [],
  view: null,
  rowReactKeys: [],
  expandedRows: [],
  placeholder: 'empty',
  emptyContent: undefined,
});

const NONE_CHOSEN: SelectionView = {
  chosen: new Set<DataGridKey>(),
  header: { checked: false, indeterminate: false, disabled: true } satisfies ScopeState,
};

/** What is chosen, apart from the rest: only the rows that read it, and the title, draw for a change. */
export const SelectionViewContext = createContext<SelectionView>(NONE_CHOSEN);

/**
 * The one cell with `tabindex="0"`: `row` is negative for a cell of the heading (-1 the last heading row, the
 * filter row when there is one; see `isTitlePlace`), else an index of `rows`. Apart from the
 * rest so that the keyboard moving it draws the title and the body, which pass what each row needs of
 * it as props, and not every row that reads the grid's context.
 */
export const ActiveContext = createContext<ActivePlace | null>(null);

/**
 * What the window of a virtual grid, which the body keeps, and the rest of the grid say to each
 * other. The grid makes it once, and each side writes its own member when it commits.
 */
export interface WindowLink {
  /**
   * Scrolls the frame the least it takes for the row at an index of `rows` to be under the heading,
   * and draws the window there now: the body's. Nothing before the body is mounted.
   */
  scrollToIndex: (index: number) => void;
  /**
   * Called by the body after a commit that moved its window: the keyboard focuses the row it asked
   * to be drawn, which a commit of the body alone (a scroll, a row brought into view) draws.
   */
  drawn: () => void;
}

/**
 * What the body of a virtual grid needs to keep its window; `null` when every row is drawn. The
 * window is the body's own state, not the grid's: a scroll changes it once a frame, and only the
 * body and the rows that come draw again, not the heading, the toolbar or the grid's effects.
 */
export interface VirtualWindow {
  /** The height of a data row as the stylesheet draws it. */
  rowHeight: number;
  /**
   * The height of a group row as the stylesheet draws it: its density's, which is not the caller's
   * `rowHeight`. The same as `rowHeight` where nothing is grouped.
   */
  groupRowHeight: number;
  /** The distance between the tops of two rows before one is measured. */
  estimate: number;
  /** How many rows the first window has, before the frame is measured (on the server too). */
  firstRows: number;
  /** The row the keyboard is leaving for one not drawn yet, kept until the focus has left it. */
  held: number | undefined;
  link: { readonly current: WindowLink };
}

export const VirtualContext = createContext<VirtualWindow | null>(null);

export const GridContext = createContext<GridContextValue | null>(null);

/**
 * The context of the grid the part is in. The parts are internal and always inside a grid, so a
 * missing context is a mistake of the library's own, not of a caller; it is the one place that throws.
 */
export function useGridContext<TRow>(): GridContextValue<TRow> {
  const context = useContext(GridContext);
  if (!context) throw new Error('A part of the DataGrid was used outside a DataGrid.');
  return context as GridContextValue<TRow>;
}
