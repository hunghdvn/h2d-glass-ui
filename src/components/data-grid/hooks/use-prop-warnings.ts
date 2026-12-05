import { useEffect } from 'react';
import { devWarn } from '../../../internal/warn';

interface PropWarnings {
  /** What `normalizeProps` found wrong with the props that hold data and state, said once each. */
  normalized: readonly string[];
  rowHeightIsValid: boolean;
  /** `weekStartsOn` left out, or a whole number from 0 to 6. */
  weekStartsOnIsValid: boolean;
  /** `filterRow.datePresets` left out, `false` or an array. */
  datePresetsIsValid: boolean;
  /** `selectAllMode="all"` in server mode, which has no rows beyond the page. */
  allIsPage: boolean;
  /** `scrolling="virtual"` without a `height` that is a prop. */
  virtualNeedsHeight: boolean;
  /** `scrolling="virtual"` in server mode. */
  virtualNotRemote: boolean;
  /** `scrolling="virtual"` with `renderDetail`: a detail has no fixed height, so the grid scrolls as usual. */
  virtualWithDetail: boolean;
  /** `scrolling="virtual"` with `paging` given. */
  virtualHasNoPages: boolean;
  /** Server mode without `totalCount`. */
  missingCount: boolean;
  /** Server mode with a funnel on a column that has no `headerFilter.values`. */
  missingHeaderValues: boolean;
  /** Server mode with a grouping, which the grid holds and does not apply. */
  remoteGrouping: boolean;
  remoteGroupPanel: boolean;
  /** A summary item that names a column the grid does not have. */
  summaryNoColumn: boolean;
  /** A summary item whose type is none of the five and no function. */
  summaryNoType: boolean;
  /** Two summary items with one id: the first stays. */
  summaryRepeated: boolean;
  /** Server mode with group totals asked for, which are not drawn. */
  remoteGroupTotals: boolean;
  /** Server mode with `csvExport`: the button writes the rows of the page, which nothing on screen says. */
  remoteCsvExport: boolean;
  /** `rowReorder` with no `onRowReorder`: the handles are drawn and a move calls nothing. */
  reorderWithoutHandler: boolean;
  /** A `renderDetail` that is defined and no function: the grid has no details. */
  renderDetailShape: boolean;
  /** A `rowHasDetail` that is defined and no function: every row has a detail. */
  rowHasDetailShape: boolean;
  /** `editing` with no `onSaving`: a save has nowhere to go and drops the change. */
  editingWithoutSaving: boolean;
  /** A value column that asks to be edited and has no `setValue`: it is shown as text. */
  editableWithoutSetValue: boolean;
  /** `multiline` on a column of editing that is not a string column. */
  multilineNotString: boolean;
}

/**
 * The warnings about the props of a grid, each from an effect, so each is said after the commit and
 * once. The grid works the booleans out where it uses the values; this says what is wrong with them.
 */
export function usePropWarnings({
  normalized,
  rowHeightIsValid,
  weekStartsOnIsValid,
  datePresetsIsValid,
  allIsPage,
  virtualNeedsHeight,
  virtualNotRemote,
  virtualWithDetail,
  virtualHasNoPages,
  missingCount,
  missingHeaderValues,
  remoteGrouping,
  remoteGroupPanel,
  summaryNoColumn,
  summaryNoType,
  summaryRepeated,
  remoteGroupTotals,
  remoteCsvExport,
  reorderWithoutHandler,
  renderDetailShape,
  rowHasDetailShape,
  editingWithoutSaving,
  editableWithoutSetValue,
  multilineNotString,
}: PropWarnings): void {
  useEffect(() => {
    if (renderDetailShape) {
      devWarn('<DataGrid> renderDetail is not a function; the grid has no details.');
    }
  }, [renderDetailShape]);
  useEffect(() => {
    if (rowHasDetailShape) {
      devWarn('<DataGrid> rowHasDetail is not a function; every row has a detail.');
    }
  }, [rowHasDetailShape]);
  useEffect(() => {
    for (const message of normalized) devWarn(message);
  }, [normalized]);
  useEffect(() => {
    if (!rowHeightIsValid) {
      devWarn(
        '<DataGrid> rowHeight is not a finite number above 0; the height of the density and variant is used.',
      );
    }
  }, [rowHeightIsValid]);
  useEffect(() => {
    if (!weekStartsOnIsValid) {
      devWarn('<DataGrid> weekStartsOn is a whole number from 0 to 6; 0 is used.');
    }
  }, [weekStartsOnIsValid]);
  useEffect(() => {
    if (!datePresetsIsValid) {
      devWarn(
        '<DataGrid> filterRow.datePresets is false or an array of presets; the default presets are used.',
      );
    }
  }, [datePresetsIsValid]);
  useEffect(() => {
    if (allIsPage) {
      devWarn(
        '<DataGrid> selectAllMode "all" needs every row, which server mode does not have; "page" is used.',
      );
    }
  }, [allIsPage]);
  useEffect(() => {
    if (virtualNeedsHeight) {
      devWarn('<DataGrid> scrolling="virtual" needs the height prop; the grid scrolls as usual.');
    }
  }, [virtualNeedsHeight]);
  useEffect(() => {
    if (virtualNotRemote) {
      devWarn(
        '<DataGrid> scrolling="virtual" is not for server mode (remote); the grid scrolls as usual.',
      );
    }
  }, [virtualNotRemote]);
  useEffect(() => {
    if (virtualWithDetail) {
      devWarn(
        '<DataGrid> scrolling="virtual" with renderDetail: the rows of a detail have no fixed height, so the grid scrolls as usual, with pages (paging={false} keeps one scroll).',
      );
    }
  }, [virtualWithDetail]);
  useEffect(() => {
    if (virtualHasNoPages) {
      devWarn('<DataGrid> scrolling="virtual" has no pages; paging is ignored.');
    }
  }, [virtualHasNoPages]);
  useEffect(() => {
    if (missingCount) {
      devWarn(
        '<DataGrid> remote needs totalCount for the count and the pages; the rows of data are counted.',
      );
    }
  }, [missingCount]);
  useEffect(() => {
    if (missingHeaderValues) {
      devWarn(
        "<DataGrid> in server mode a column's header filter needs headerFilter.values; the values of the page are listed.",
      );
    }
  }, [missingHeaderValues]);
  useEffect(() => {
    if (remoteGrouping) {
      devWarn(
        '<DataGrid> remote does not group: grouping is held and ignored; group on the server.',
      );
    }
  }, [remoteGrouping]);
  useEffect(() => {
    if (remoteGroupPanel) {
      devWarn('<DataGrid> remote does not group: the group panel is not shown.');
    }
  }, [remoteGroupPanel]);
  useEffect(() => {
    if (summaryNoColumn) {
      devWarn(
        '<DataGrid> a summary item names a column the grid does not have (its column or its field); it is left out.',
      );
    }
  }, [summaryNoColumn]);
  useEffect(() => {
    if (summaryNoType) {
      devWarn(
        "<DataGrid> a summary item has no usable type (use 'count', 'sum', 'avg', 'min', 'max' or a function); it is left out.",
      );
    }
  }, [summaryNoType]);
  useEffect(() => {
    if (summaryRepeated) {
      devWarn(
        '<DataGrid> two summary items have the same id (the id they have, else type and field); the second is left out: give the item an id.',
      );
    }
  }, [summaryRepeated]);
  useEffect(() => {
    if (remoteGroupTotals) {
      devWarn('<DataGrid> remote has no group totals; they are not shown.');
    }
  }, [remoteGroupTotals]);
  useEffect(() => {
    if (remoteCsvExport) {
      devWarn(
        '<DataGrid> csvExport in server mode: the Export CSV button writes only the rows of the current page; export the whole data on the server.',
      );
    }
  }, [remoteCsvExport]);
  useEffect(() => {
    if (editingWithoutSaving) {
      devWarn('<DataGrid editing> has no onSaving: changes are dropped.');
    }
  }, [editingWithoutSaving]);
  useEffect(() => {
    if (editableWithoutSetValue) {
      devWarn(
        '<DataGrid> a column with value and no setValue cannot be edited; it is shown as text.',
      );
    }
  }, [editableWithoutSetValue]);
  useEffect(() => {
    if (multilineNotString) {
      devWarn('<DataGrid> multiline is for string columns; it is ignored.');
    }
  }, [multilineNotString]);
  useEffect(() => {
    if (reorderWithoutHandler) {
      devWarn('<DataGrid> rowReorder has no onRowReorder: rows cannot move.');
    }
  }, [reorderWithoutHandler]);
}
