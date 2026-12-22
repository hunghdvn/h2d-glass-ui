import type { ThemeName } from '../src/styles/theme/values';
import type { CheckId } from './lib/contrast';

/** What one row of spec §4.9 is about. Shared by every exception in that row. */
export interface ExceptionRowInfo {
  readonly description: string;
  /** WCAG 2.2 success criteria the row falls short of. */
  readonly criterion: string;
  /** The AA minimum in words, when it is more than the check's single threshold. */
  readonly minimum?: string;
}

export interface KnownException extends ExceptionRowInfo {
  /** Row number in spec §4.9 and in the docs Accessibility table. */
  readonly row: number;
  readonly theme: ThemeName;
  readonly check: CheckId;
  /** Contrast measured with the approved mockup values, rounded down. Getting worse fails CI. */
  readonly recorded: number;
}

const D = {
  1: {
    description:
      'Control borders (input, the frame of a TimePicker, the frame of a DateTimePicker, the frame of a DateRangePicker, the frame of a MonthPicker, the border of a preset chip of a DateRangePicker, checkbox, radio, switch when off, and the input and the select of ' +
      'the filter row of a DataGrid, and the search field in the popover of its header filter) against the surface',
    criterion: '1.4.11',
  },
  2: {
    description:
      'Focus ring on Button, IconButton, Checkbox, Radio and Switch, on the button of a Stepper ' +
      'step, on a row of a List, on a Stat that can be pressed, on the star of a Rating that has the keyboard focus, on the edit button of an InlineEdit, on a card of a Kanban, the collapse button of a column and the strip of a collapsed column, the handle of a card of a Kanban, on the sort button and the scroll frame of a Table, on the sort button, the button of a column menu, the funnel of a header filter, the button of the column chooser, the export button, the pager buttons, ' +
      'the operator button of a filter cell, the "Clear filter" button of an empty grid, the button and the switch of the filter panel, ' +
      'the buttons of the chips of the group panel, the detail toggle and the handle of a row, ' +
      'the buttons of the column of actions of a DataGrid (Edit, Delete, Undo, Save and Cancel) and of its save bar ' +
      '(Discard changes and Save changes, whose ring is also measured on the fill of the bar) ' +
      'and the boxes of the selection column of a DataGrid, on the link of ' +
      'an AppShellBrand and the skip link of an AppShell, on an item and the button of a group of ' +
      'a Nav, on the clear button of a SearchField and the button of a UserMenu, on the highlighted time of the time column of a DateTimePicker while it has the keyboard focus, on the highlighted preset of the presets column of a DateRangePicker while it has the keyboard focus, on a preset chip of a DateRangePicker, on a month of a MonthPicker, and on an ' +
      'invalid Input or Textarea, whose border stays red while focused',
    criterion: '1.4.11',
  },
  3: {
    description:
      'Input and Textarea border while focused (when not invalid), and the frame of the cell of a DataGrid ' +
      'that holds the focus in an editor, and the 2px accent bar under the input of a DateRangePicker that the next press on its calendar sets, on the colour of a control',
    criterion: '1.4.11',
  },
  4: {
    description:
      'White text and check marks on the accent gradient, the key of a Kbd on a `primary` Button, and the chosen month of a MonthPicker, and the icon on the `accent` tile of a Timeline `cards`',
    criterion: '1.4.3, 1.4.11',
    minimum: '4.5:1 text, 3:1 check marks',
  },
  5: {
    description:
      'Accent fill of checked states (checkbox, radio dot, switch on), the bar under the ' +
      'selected underline tab and the bar of a done step in a Stepper `bars`, and the chosen month of a MonthPicker, and the filled stars of a Rating, against the surface',
    criterion: '1.4.11',
  },
  6: {
    description:
      'Muted text on the brightest reference backdrop, the muted text of a Combobox option ' +
      'while filtering and of its status row, the weekday row of a Calendar, the weekday rows of both months of a Calendar with two months, the AM/PM of a time in the list of a TimePicker, the AM/PM of a time in the time column of a DateTimePicker, the value of a ' +
      'Progress `thin`, in a Stepper the number, title and description of a step not reached, the ' +
      'description of every step and the "Step N" line of a step not reached, in a List the ' +
      'description and the end cell of a row, and in a Table `striped` and `minimal` the column ' +
      'headings and the icon of a column that is not sorted, the text of an AppShell footer, the count in the pager of a DataGrid, the hint of its form, the lock in the column chooser of a DataGrid, the "(Blanks)" line of the list of a header filter, in a Stat the label, the suffix, the comparison and the label of its bar, the description of an EmptyState, the label and the "—" of an empty value of a DescriptionList, the hint and the "Saving…" line of an InlineEdit, in a Timeline the time, the line under the title, the label of a group of `rail`, the day line of `gutter` and the title of an upcoming item, in a Kanban the count and the summary of a column, the words and the icon of an empty column, the count and the icon of a collapsed column, and the `ghost` buttons of the head and the foot of a column at rest, and in ' +
      'a Nav the title of a section and of the flyout of a group at the rail, and the count of `bar`, ' +
      'and in a UserMenu the line under the name at the top of the menu, and in the notifications ' +
      'panel of the recipe the time of a notification',
    criterion: '1.4.3',
  },
  7: {
    description:
      'Accent text on the accent wash: an accent Badge, a selected pill tab, the current page, the ' +
      'title of the current step of a Stepper `compact`, the title of the current row of a List, the ' +
      'text and icon of the current item of a Nav `pill`, the text and the check of the chosen preset of a DateRangePicker, in its column and on its chip',
    criterion: '1.4.3',
  },
  8: {
    description:
      'The accent wash against the panel or surface: a highlighted menu item, Select option or a time in the list of a TimePicker, a time in the time column of a DateTimePicker, the highlighted preset of the presets column of a DateRangePicker, the background of the chosen preset and of the chosen chip of a DateRangePicker, a ' +
      'selected pill tab, the current page, the pill of the current step of a Stepper `compact`, ' +
      'the background of the current row of a List, the background of the current item of a Nav ' +
      '`pill`',
    criterion: '1.4.11',
  },
  9: {
    description:
      'Muted icon, shortcut and submenu chevron on a highlighted menu item or option (the icon at ' +
      'the end of an item of a ThemeMenuGroup too), the AM/PM of the highlighted time in the list of a TimePicker, the AM/PM of the highlighted time in the time column of a DateTimePicker, the hint ' +
      'of a FileUpload zone while files are over it, the description of the current step of a ' +
      'Stepper `compact`, the description and end cell of the current row of a List, and the muted ' +
      'text on a chosen row of a Table or a DataGrid',
    criterion: '1.4.3, 1.4.11',
    minimum: '4.5:1 shortcut text, 3:1 icons',
  },
  10: {
    description:
      'Danger text on a highlighted danger menu item, and the title and description of a failed ' +
      'step in a Stepper `compact`',
    criterion: '1.4.3',
  },
  11: {
    description:
      'Accent fill of a chosen checkbox on a highlighted option of a multiple Select, against the ' +
      'accent wash of the row',
    criterion: '1.4.11',
  },
  12: {
    description:
      'Muted text of a segmented tab on its track, the description of a row of a List that can ' +
      'be pressed, the description of a pressable Stepper step, and the muted text on a row of a ' +
      'Table or a DataGrid, under the pointer (`inset` and `plain`; `cards` in dark), the AM/PM of a time in the list of a TimePicker under the pointer, the AM/PM of a time in the time column of a DateTimePicker under the pointer, the label, the suffix and the comparison of a Stat that can be pressed, under the pointer (dark), the label of a row of a DescriptionList that holds an InlineEdit under the pointer (an `inset` item whose band darkens too), the day line and the line under the title of a Timeline `gutter` item under the pointer, and the time and the title of an upcoming one, the count on the strip of a collapsed Kanban column under the pointer (dark), and the count of a Nav ' +
      '`bar` under the pointer',
    criterion: '1.4.3',
  },
  13: { description: 'Selected segmented tab against its track', criterion: '1.4.11' },
  14: {
    description:
      'The icon and bar of an info toast, the 2px border of the dot of the current step in a ' +
      'Stepper `circles`, the 1.5px outline of the current row of a List `cards`, and the 3px bar of ' +
      'the current item of a Nav `bar` at the rail, and the dot of an unread notification in the ' +
      'recipe, and the 2px guide that a column being resized draws down a DataGrid and the 3px drop ' +
      'line of a column or a row being dragged, and the border of its group panel and the 3px bar that shows the ' +
      'slot while a title or a chip is over it, and the border of the chosen preset chip of a DateRangePicker, and the 1px inner edge of the current month of a MonthPicker, and the 1.5px outline of the current card of a Kanban, and the 2px outline of a column or a strip of a Kanban that a card is dragged over, against the surface',
    criterion: '1.4.11',
  },
  15: { description: 'Tick dots under a Slider track, against the surface', criterion: '1.4.11' },
  16: {
    description:
      'Slider and Progress track, and the bar of a step not reached in a Stepper `bars`, against ' +
      'the surface',
    criterion: '1.4.11',
  },
  17: {
    description: 'Slider thumb against its track and against the filled part',
    criterion: '1.4.11',
  },
  18: {
    description: 'A day of the month before or after in a Calendar, muted text at half opacity',
    criterion: '1.4.3',
  },
  19: {
    description:
      'Dashed edge of a FileUpload zone, and of the box of an empty column of a Kanban, against the surface',
    criterion: '1.4.11',
  },
  20: {
    description:
      'The browse word of a FileUpload zone, accent text on the zone background, and the number ' +
      'of a level of the sort in the heading of a DataGrid `lined`, and the "Clear filter" button of its filter panel',
    criterion: '1.4.3',
  },
  21: {
    description:
      'The size of a file in a FileUpload list, muted text on the row background, and the ' +
      'description of an Alert `plain`',
    criterion: '1.4.3',
  },
  22: {
    description:
      'The hint of a FileUpload zone, muted text on the zone background, the description of an ' +
      'Alert `stripe`, the column headings of a Table `lined` and of a DataGrid `lined`, the "and" of the filter panel of a DataGrid, ' +
      'and the "Group by" and the hint of its group panel',
    criterion: '1.4.3',
  },
  23: {
    description:
      'The icon of an info Alert (accent colour) against its background: the bar and icon of ' +
      '`stripe`, the icon on the tint of `tinted`, the icon on its circle in `plain`',
    criterion: '1.4.11',
  },
  24: {
    description: 'The title of an Alert `tinted`, in its status colour, on the tinted background',
    criterion: '1.4.3',
  },
  25: {
    description: 'The description of an Alert `tinted`, text on the tinted background',
    criterion: '1.4.3',
  },
  26: {
    description:
      'Accent text on the control background: the title of an info Alert `plain`, and the number ' +
      'of the current step in a Stepper `circles` and `compact`',
    criterion: '1.4.3',
  },
  27: {
    description:
      'The filled part of a Progress `thin` or `inline` (accent gradient, success and danger ' +
      'colours) against its track, and the filled half of the bar of the current step in a Stepper ' +
      '`bars`',
    criterion: '1.4.11',
  },
  28: {
    description:
      'The filled part of a Progress `glow`, with the light on its upper half, against its track',
    criterion: '1.4.11',
  },
  29: {
    description:
      'Accent text on the surface: the value of a Progress `glow`, the "Step N" line of a ' +
      'done or current step in a Stepper `bars`, and the label of the group of a Nav `pill` that ' +
      'holds the current page, and the "Mark all as read" button of the notifications recipe, and the word of the level of a Rating, a link in the value of a DescriptionList, and the invitation of an empty InlineEdit',
    criterion: '1.4.3',
  },
  30: {
    description:
      'The ring of a step not reached yet (the muted text colour at 65%) against the surface, in a ' +
      'Stepper `circles` and `compact`, and the dashed edge of an upcoming item of a Timeline: its mark in `rail` and `gutter`, its tile and its card in `cards`',
    criterion: '1.4.11',
  },
  31: {
    description:
      'The accent line on the accent wash of the current step or row: the border of the dot of the ' +
      'current step in a Stepper `compact`, and the bar of the current row of a List `inset`',
    criterion: '1.4.11',
  },
  32: {
    description:
      'The text of a Badge on a row of a Table or a DataGrid under the pointer (the control track), of a ' +
      'Badge in the end cell of a List row that can be pressed, under the pointer, and of the ' +
      'count Badge of an item of a Nav `pill` under the pointer, and of the chip of the change of a Stat that can be pressed, under the pointer (dark), and of a Badge in the value of a row that holds an InlineEdit, under the pointer, and of a Badge in a Timeline `gutter` item under the pointer',
    criterion: '1.4.3',
  },
  33: {
    description:
      'The text on the odd row of a Table `striped` (the control track at 50%): the muted text ' +
      'in dark, and the text of a Badge (a DataGrid `striped` too)',
    criterion: '1.4.3',
  },
  34: {
    description: 'The text of a Badge on a chosen row of a Table or a DataGrid (the accent wash)',
    criterion: '1.4.3',
  },
  35: {
    description:
      'The 3px bar of the current item of a Nav `bar` (the solid accent) against the 18% tint of ' +
      'the accent that the item has behind it',
    criterion: '1.4.11',
  },
  36: {
    description:
      'The text of the key hint of a SearchField (`⌘K`, muted text on the secondary control ' +
      'background), in the field and in the tooltip of a collapsed field',
    criterion: '1.4.3',
  },
  37: {
    description:
      'The text of a Kbd (muted text on the secondary control background) in a sentence, in the hint of an InlineEdit, in a ' +
      'menu, on the highlighted item of a menu, on a `secondary` Button and in a tooltip; on a ' +
      'focused `danger` item of a menu the text has the colour of the item',
    criterion: '1.4.3',
  },
  38: {
    description:
      'The 2px frame of the solid accent on the cell of a DataGrid that has the keyboard focus, ' +
      'against the cell: on the glass, on the row under the pointer and on a chosen row; and the same ' +
      'frame inside the time column of a DateTimePicker that has the keyboard focus on a day with no time left',
    criterion: '1.4.11',
  },
  39: {
    description:
      'The thin line between the titles of the columns of a DataGrid that a column is resized by ' +
      '(the muted text at 60%), and the 3px bar of the solid accent that the pointer makes of it, ' +
      'against the solid sticky heading (light only: dark meets 3:1)',
    criterion: '1.4.11',
  },
  40: {
    description:
      'The muted text of a group row of a DataGrid (the name of the column, the count of rows, the ' +
      '"Total:" of a group total and the "(continued)" of a group carried onto the next page, ' +
      '`--flg-text-muted`) on its band (`--flg-control-track` at 75% on the first level, at 35% below ' +
      'it); the value of the group is the text colour and meets 4.5:1',
    criterion: '1.4.3',
  },
  41: {
    description:
      'The dashed 1.5px frame of the solid accent on a changed cell of a DataGrid in batch mode, ' +
      'against the 12% wash of the accent that the cell has',
    criterion: '1.4.11',
  },
  42: {
    description:
      'The text on the 12% accent wash of a new row and of a changed cell of a DataGrid: the "+ ' +
      '(new)" of a new row (the accent text and the muted text) and the text of a Badge',
    criterion: '1.4.3',
  },
  43: {
    description:
      'A DataGrid row marked for deletion, struck through: the muted text and the text of a Badge ' +
      'on the red wash (`--flg-highlight-danger-bg`)',
    criterion: '1.4.3',
  },
  44: {
    description:
      'The text on the band of each item of a DescriptionList `inset` (the control track at 60%): the muted label, a link in the value, the text of a Badge in the value',
    criterion: '1.4.3',
  },
  45: {
    description:
      'The text on the background of a row that holds an InlineEdit: a link on the band under the pointer, which is also a link in the content of a Timeline `gutter` item under the pointer; on the "Saved" flash (success at the status alpha, about a second) the muted label, a link and the text of a Badge',
    criterion: '1.4.3',
  },
  46: {
    description:
      'The outline of an empty star of a Rating (the muted text at 70%) against the surface and against the glass inside the star',
    criterion: '1.4.11',
  },
  47: {
    description:
      'The text of a Badge on the current card of a Kanban (`--flg-selected-bg` over the solid tint of the card)',
    criterion: '1.4.3',
  },
  48: {
    description:
      'Text on the accent washes of moving a card of a Kanban: the text of a Badge on the "just moved" strip ' +
      '(`--flg-accent-solid` at 16% over the card, for about a second); on the wash of the target column ' +
      'during a drag (`--flg-accent-solid` at 9% over the surface), the muted text and the text of a Badge',
    criterion: '1.4.3',
  },
  49: {
    description:
      'The marks of the drop place of a Kanban during a drag: the 2px `--flg-accent-solid` outline of the ' +
      'target column or strip against its 9% wash (against the surface: row 14), and the 1.5px dashed edge ' +
      'of the slot against the slot (7%) and against the wash of the target column',
    criterion: '1.4.11',
  },
} as const satisfies Record<number, ExceptionRowInfo>;

/** Spec §4.9. The default theme keeps the approved mockup values, so these gaps are accepted. */
export const KNOWN_EXCEPTIONS: readonly KnownException[] = [
  { row: 1, theme: 'light', check: 'control-border', recorded: 1.28, ...D[1] },
  { row: 1, theme: 'dark', check: 'control-border', recorded: 1.31, ...D[1] },
  { row: 2, theme: 'light', check: 'focus-indicator', recorded: 1.2, ...D[2] },
  { row: 2, theme: 'dark', check: 'focus-indicator', recorded: 1.23, ...D[2] },
  // The same ring on the fill of the save bar (final review of Plan F): lower than on the surface.
  { row: 2, theme: 'light', check: 'grid-savebar-focus', recorded: 1.18, ...D[2] },
  { row: 2, theme: 'dark', check: 'grid-savebar-focus', recorded: 1.19, ...D[2] },
  { row: 3, theme: 'dark', check: 'input-focus-border', recorded: 2.06, ...D[3] },
  { row: 4, theme: 'dark', check: 'on-accent-start', recorded: 3.63, ...D[4] },
  { row: 4, theme: 'dark', check: 'on-accent-end', recorded: 2.24, ...D[4] },
  { row: 5, theme: 'dark', check: 'checked-fill', recorded: 2.26, ...D[5] },
  { row: 5, theme: 'dark', check: 'tab-indicator', recorded: 2.26, ...D[5] },
  { row: 6, theme: 'dark', check: 'text-muted', recorded: 4.1, ...D[6] },
  { row: 6, theme: 'dark', check: 'combobox-unmatched-text', recorded: 4.1, ...D[6] },
  { row: 6, theme: 'dark', check: 'calendar-weekday-text', recorded: 4.1, ...D[6] },
  { row: 7, theme: 'light', check: 'badge-accent', recorded: 3.4, ...D[7] },
  { row: 7, theme: 'dark', check: 'badge-accent', recorded: 3.76, ...D[7] },
  { row: 7, theme: 'light', check: 'selected-text', recorded: 3.4, ...D[7] },
  { row: 7, theme: 'dark', check: 'selected-text', recorded: 3.76, ...D[7] },
  { row: 8, theme: 'light', check: 'highlight-indicator', recorded: 1.15, ...D[8] },
  { row: 8, theme: 'dark', check: 'highlight-indicator', recorded: 1.18, ...D[8] },
  { row: 8, theme: 'light', check: 'selected-indicator', recorded: 1.15, ...D[8] },
  { row: 8, theme: 'dark', check: 'selected-indicator', recorded: 1.18, ...D[8] },
  { row: 9, theme: 'light', check: 'highlight-icon', recorded: 4.37, ...D[9] },
  { row: 9, theme: 'dark', check: 'highlight-icon', recorded: 3.6, ...D[9] },
  { row: 9, theme: 'light', check: 'dropzone-hint-drag', recorded: 4.37, ...D[9] },
  { row: 9, theme: 'dark', check: 'dropzone-hint-drag', recorded: 3.6, ...D[9] },
  { row: 10, theme: 'light', check: 'highlight-danger-text', recorded: 4.24, ...D[10] },
  { row: 11, theme: 'light', check: 'highlight-chosen-box', recorded: 2.61, ...D[11] },
  { row: 11, theme: 'dark', check: 'highlight-chosen-box', recorded: 1.91, ...D[11] },
  { row: 12, theme: 'light', check: 'segmented-text', recorded: 4.1, ...D[12] },
  { row: 12, theme: 'dark', check: 'segmented-text', recorded: 3.36, ...D[12] },
  { row: 13, theme: 'light', check: 'segmented-indicator', recorded: 1.24, ...D[13] },
  { row: 13, theme: 'dark', check: 'segmented-indicator', recorded: 1.12, ...D[13] },
  { row: 14, theme: 'dark', check: 'toast-info-icon', recorded: 2.29, ...D[14] },
  { row: 15, theme: 'light', check: 'slider-tick', recorded: 2.88, ...D[15] },
  { row: 15, theme: 'dark', check: 'slider-tick', recorded: 2.82, ...D[15] },
  { row: 16, theme: 'light', check: 'slider-track', recorded: 1.23, ...D[16] },
  { row: 16, theme: 'dark', check: 'slider-track', recorded: 1.3, ...D[16] },
  { row: 17, theme: 'light', check: 'slider-thumb', recorded: 1.29, ...D[17] },
  { row: 17, theme: 'dark', check: 'slider-thumb', recorded: 2.24, ...D[17] },
  { row: 18, theme: 'light', check: 'calendar-outside-day', recorded: 2.04, ...D[18] },
  { row: 18, theme: 'dark', check: 'calendar-outside-day', recorded: 2.14, ...D[18] },
  { row: 19, theme: 'light', check: 'dropzone-border', recorded: 1.89, ...D[19] },
  { row: 19, theme: 'dark', check: 'dropzone-border', recorded: 1.99, ...D[19] },
  { row: 20, theme: 'dark', check: 'dropzone-link', recorded: 3.79, ...D[20] },
  { row: 21, theme: 'dark', check: 'file-meta-text', recorded: 3.71, ...D[21] },
  { row: 22, theme: 'dark', check: 'dropzone-hint-text', recorded: 3.64, ...D[22] },
  { row: 23, theme: 'dark', check: 'alert-stripe-icon', recorded: 2.02, ...D[23] },
  { row: 23, theme: 'dark', check: 'alert-tinted-icon', recorded: 1.84, ...D[23] },
  { row: 23, theme: 'dark', check: 'alert-plain-icon', recorded: 1.88, ...D[23] },
  { row: 24, theme: 'dark', check: 'alert-tinted-title', recorded: 3.37, ...D[24] },
  { row: 25, theme: 'dark', check: 'alert-tinted-text', recorded: 4.16, ...D[25] },
  { row: 26, theme: 'dark', check: 'alert-plain-title', recorded: 3.9, ...D[26] },
  { row: 26, theme: 'dark', check: 'stepper-current-number', recorded: 3.33, ...D[26] },
  { row: 27, theme: 'light', check: 'progress-fill', recorded: 2.45, ...D[27] },
  { row: 27, theme: 'dark', check: 'progress-fill', recorded: 1.74, ...D[27] },
  { row: 28, theme: 'light', check: 'progress-glow-fill', recorded: 1.62, ...D[28] },
  { row: 28, theme: 'dark', check: 'progress-glow-fill', recorded: 1.74, ...D[28] },
  { row: 29, theme: 'light', check: 'accent-text-on-surface', recorded: 3.95, ...D[29] },
  { row: 29, theme: 'dark', check: 'accent-text-on-surface', recorded: 4.44, ...D[29] },
  { row: 30, theme: 'light', check: 'stepper-ring', recorded: 2.63, ...D[30] },
  { row: 30, theme: 'dark', check: 'stepper-ring', recorded: 2.63, ...D[30] },
  { row: 31, theme: 'light', check: 'current-edge', recorded: 2.61, ...D[31] },
  { row: 31, theme: 'dark', check: 'current-edge', recorded: 2.01, ...D[31] },
  { row: 32, theme: 'light', check: 'table-hover-badge', recorded: 2.8, ...D[32] },
  { row: 32, theme: 'dark', check: 'table-hover-badge', recorded: 3.03, ...D[32] },
  { row: 33, theme: 'dark', check: 'table-stripe-text-muted', recorded: 3.71, ...D[33] },
  { row: 33, theme: 'light', check: 'table-stripe-badge', recorded: 3.09, ...D[33] },
  { row: 33, theme: 'dark', check: 'table-stripe-badge', recorded: 3.37, ...D[33] },
  { row: 34, theme: 'light', check: 'table-selected-badge', recorded: 2.97, ...D[34] },
  { row: 34, theme: 'dark', check: 'table-selected-badge', recorded: 3.27, ...D[34] },
  { row: 35, theme: 'light', check: 'nav-bar-indicator', recorded: 2.52, ...D[35] },
  { row: 35, theme: 'dark', check: 'nav-bar-indicator', recorded: 2.03, ...D[35] },
  { row: 36, theme: 'dark', check: 'kbd-text', recorded: 3.31, ...D[36] },
  { row: 37, theme: 'dark', check: 'kbd-key-text', recorded: 3.23, ...D[37] },
  { row: 38, theme: 'light', check: 'grid-cell-focus', recorded: 2.45, ...D[38] },
  { row: 38, theme: 'dark', check: 'grid-cell-focus', recorded: 1.86, ...D[38] },
  { row: 39, theme: 'light', check: 'grid-resize-line', recorded: 2.89, ...D[39] },
  { row: 40, theme: 'light', check: 'grid-group-text-muted', recorded: 4.33, ...D[40] },
  { row: 40, theme: 'dark', check: 'grid-group-text-muted', recorded: 3.53, ...D[40] },
  { row: 41, theme: 'light', check: 'grid-changed-frame', recorded: 2.69, ...D[41] },
  { row: 41, theme: 'dark', check: 'grid-changed-frame', recorded: 2.11, ...D[41] },
  { row: 42, theme: 'light', check: 'grid-new-row-text', recorded: 3.49, ...D[42] },
  { row: 42, theme: 'dark', check: 'grid-new-row-text', recorded: 3.78, ...D[42] },
  { row: 42, theme: 'light', check: 'grid-wash-badge', recorded: 3.04, ...D[42] },
  { row: 42, theme: 'dark', check: 'grid-wash-badge', recorded: 3.44, ...D[42] },
  { row: 43, theme: 'light', check: 'grid-deleted-text', recorded: 3.97, ...D[43] },
  { row: 43, theme: 'dark', check: 'grid-deleted-text', recorded: 3.16, ...D[43] },
  { row: 43, theme: 'light', check: 'grid-deleted-badge', recorded: 2.71, ...D[43] },
  { row: 43, theme: 'dark', check: 'grid-deleted-badge', recorded: 2.83, ...D[43] },
  { row: 44, theme: 'light', check: 'description-band-text-muted', recorded: 4.48, ...D[44] },
  { row: 44, theme: 'dark', check: 'description-band-text-muted', recorded: 3.64, ...D[44] },
  { row: 44, theme: 'light', check: 'description-band-link', recorded: 3.48, ...D[44] },
  { row: 44, theme: 'dark', check: 'description-band-link', recorded: 3.79, ...D[44] },
  { row: 44, theme: 'light', check: 'description-band-badge', recorded: 3.03, ...D[44] },
  { row: 44, theme: 'dark', check: 'description-band-badge', recorded: 3.3, ...D[44] },
  { row: 45, theme: 'light', check: 'inline-edit-hover-link', recorded: 3.19, ...D[45] },
  { row: 45, theme: 'dark', check: 'inline-edit-hover-link', recorded: 3.42, ...D[45] },
  { row: 45, theme: 'light', check: 'inline-edit-saved-text-muted', recorded: 4.29, ...D[45] },
  { row: 45, theme: 'dark', check: 'inline-edit-saved-text-muted', recorded: 3.1, ...D[45] },
  { row: 45, theme: 'light', check: 'inline-edit-saved-link', recorded: 3.33, ...D[45] },
  { row: 45, theme: 'dark', check: 'inline-edit-saved-link', recorded: 3.09, ...D[45] },
  { row: 45, theme: 'light', check: 'inline-edit-saved-badge', recorded: 2.91, ...D[45] },
  { row: 45, theme: 'dark', check: 'inline-edit-saved-badge', recorded: 2.79, ...D[45] },
  { row: 46, theme: 'light', check: 'rating-empty-star', recorded: 2.88, ...D[46] },
  { row: 46, theme: 'dark', check: 'rating-empty-star', recorded: 2.62, ...D[46] },
  { row: 47, theme: 'light', check: 'kanban-card-current-badge', recorded: 4.09, ...D[47] },
  { row: 48, theme: 'light', check: 'kanban-card-moved-badge', recorded: 4.01, ...D[48] },
  { row: 48, theme: 'dark', check: 'kanban-target-text-muted', recorded: 3.86, ...D[48] },
  { row: 48, theme: 'light', check: 'kanban-target-badge', recorded: 3.13, ...D[48] },
  { row: 48, theme: 'dark', check: 'kanban-target-badge', recorded: 3.52, ...D[48] },
  { row: 49, theme: 'light', check: 'kanban-target-outline', recorded: 2.77, ...D[49] },
  { row: 49, theme: 'dark', check: 'kanban-target-outline', recorded: 2.15, ...D[49] },
  { row: 49, theme: 'light', check: 'kanban-slot-edge', recorded: 2.59, ...D[49] },
  { row: 49, theme: 'dark', check: 'kanban-slot-edge', recorded: 2.06, ...D[49] },
];
