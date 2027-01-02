# h2d-glass-ui

## 0.9.0

### Minor Changes

- 54ce7f8: Phase 10 of the roadmap: motion. The components move when something changes. You write no code for it, and no prop and no export has changed. The page [Motion](https://hunghdvn.github.io/h2d-glass-ui/?path=/docs/docs-motion--docs) shows it and has the details.
  
  What you get:
  
  - A button gets a little smaller when it is pressed. The mark of a checkbox is drawn, and the mark of the selected item of Tabs and SegmentedControl slides to the new one.
  - Menus, popovers and pickers open from the side of their button. They fade out as they close, and so do a Tooltip and a Dialog. A Drawer, a toast and the sheet of an AppShell slide out. The links of a NavGroup and the content of an Accordion item fold down and up.
  - The rows of a List, a Timeline and a DataGrid slide when one comes, goes or changes its place, and a card of a Kanban flies to its new column, unless it is dragged there. Give each row of a List and a Timeline a `key` that stays with it, and not its index. A List in a Server Component slides too, when the page is refreshed with other rows. Another sort, filter, search, page or grouping of a DataGrid shows at once, and a DataGrid with `scrolling="virtual"` does not slide.
  - The number of a Stat counts to its new value.
  
  This is the level `soft`. For more of it, write `data-flg-motion="lively"` on `<html>`, or on any element for that part of the page. On a device that asks for less motion none of this moves. `data-flg-motion-always` on `<html>` goes against that, for a person who chooses motion in your app.
  
  What you may have to change:
  
  - **Two durations are longer.** `--flg-duration-fast` was `120ms` and is `160ms`. `--flg-duration-normal` was `200ms` and is `300ms`. This keeps the old ones:
  
    ```css
    @media (prefers-reduced-motion: no-preference) {
      :root,
      [data-flg-motion] {
        --flg-duration-fast: 120ms;
        --flg-duration-normal: 200ms;
      }
    }
    ```
  
  - **An app that turned motion off has three more tokens to set.** With only the two durations at `0ms`, what closes still fades, the number of a Stat still counts and a pressed button still gets smaller. Set all five:
  
    ```css
    :root,
    [data-flg-motion] {
      --flg-duration-fast: 0ms;
      --flg-duration-normal: 0ms;
      --flg-duration-exit: 0ms;
      --flg-duration-count: 0ms;
      --flg-press-scale: 1;
    }
    ```
  
  - **What closes or is removed can still be found for a moment.** It is closed or gone for your app at once, and a picture of it fades for up to half a second. The picture is `inert` and hidden from screen readers, and has `data-flg-leaving` on itself or on an element around it. CSS that counts children can count it: write `:nth-last-child(1 of :not([data-flg-leaving]))` instead of `:last-child`. A query for rows by a class of your own, or a test that looks for a text, can find it: leave out `[data-flg-leaving]` and what is in it. Or let your tests ask for less motion: then there is none.
  - **A Stat has two numbers in its text while it counts**, the one that is seen and the new one for screen readers. A test that reads it waits until the text is the new number alone.
  - **A List that you virtualize slides like any other, unless each row has `position: absolute`.** With only a row or two beyond what is seen, rows fade in at the edge while someone scrolls. When the List itself is moved, by a `transform`, a `top` or an empty box before it, all its rows slide at each step. `--flg-duration-normal: 0ms` in the `style` of that List stops both.
  - **A Kanban scrolls less for a card that gets the focus after a move.** A card that is out of sight came to the middle of its column in Chromium and Firefox. It comes to the nearest edge now, as it does in Safari, also on a device that asks for less motion.
  - **In a SegmentedControl, and in Tabs that are `segmented` or `pill`, the background that slides is an element of its own**, the first one in the row for that time. CSS with `:first-child` or `:nth-child` is off by one then.
  - **A Button uses its `::before` while it is pressed.** If you draw something with it, use `::after`.
  - **A popover, a menu, a tooltip or a picker that opens has two CSS animations**, `flg-float-in` and `flg-float-fade`, where it had transitions. `getAnimations()` gives both, and `animationend` comes twice.
  - **A popover is drawn smaller while it opens.** If what is in it measures itself with `getBoundingClientRect()` at that moment, use `offsetWidth` and `offsetHeight`.
  
  New to use:
  
  - The class `flg-motion-enter` lets content of your own come in as a panel does. With `--flg-motion-index` on each, the blocks of a page come one after another.
  - Tokens for the times, the distances and the curves of motion, such as `--flg-ease-spring` for a place or a size, and `--flg-ease-spring-fade`, the same curve for an `opacity`.
  
  Fixes:
  
  - Esc pressed just as a Tooltip shows in a Dialog closes the Tooltip alone. Before, it closed the Dialog as well.
  - A submenu that opens on the left stays open while the pointer goes to it at an angle. One that is closed right after it has opened does not open again by itself.
  - A Tooltip that reaches past the last tab does not make the Tabs scroll.
  - What a `<canvas>` in a card of a Kanban shows, such as a small chart, stays there while the card is dragged.
  - A double click on the edge of a column of a DataGrid leaves out an open popover when it fits the column to its cells.

## 0.8.0

### Minor Changes

- 8a922e0: Phase 9 of the roadmap: a Kanban board.
  
  - Kanban, KanbanColumn and KanbanCard: columns of cards, read from the children, with the data kept by your app. A column has a coloured dot, a count with a `limit` that warns, a `summary`, buttons of your own, a foot, an empty and a loading state, and can collapse to a strip. A card has a title that is a link (`href`, `renderLink`) or a button (`onSelect`), a line under it with a `badge`, a row of facts, an `end` for an Avatar, and can be `current` or `locked`. A read-only board renders in a Server Component; the arrow keys move between the cards, and a narrow board snaps one column to the middle.
  - Moving cards: with `onCardMove`, a card moves by a drag (a mouse anywhere on the card, a finger or a pen by its handle), by Control+Shift with an arrow key (Command on a Mac), or by a move menu (Shift+F10, the ContextMenu key or the handle). `onCardMove` is called once, with the place by index and by the keys of the new neighbours (`to.after`, `to.before`) for a filtered or paged column. `canMove` refuses a column, with a reason that is drawn and said; `order="sorted"` leaves the order to you. The focus follows the card, a live region says each move, and every drag has a key way and a menu way.
  - Types: `KanbanProps`, `KanbanColumnProps`, `KanbanCardProps`, `KanbanLabels`, `KanbanKey`, `KanbanCardMove`, `KanbanCanMove`, `KanbanOrder`, `KanbanTone` and `KanbanCardLinkProps`.
  - Docs: the page Examples/Pipeline, a sales pipeline of a CRM and a hiring pipeline of an HRM built on the board. The Record page example keeps the focus when its last activity is deleted.
  
  One fix: a real finger drags the movable `Dialog` by its title, and a DataGrid row by its handle, again; since 0.5.0 a drag of either by a real finger ended as soon as it began. The Slider, the column drag and resize of the DataGrid and its group chips share that code, so a finger that presses an element inside what they drag works there too.
  
  No change breaks existing code.

## 0.7.0

### Minor Changes

- 192ca34: Phase 8 of the roadmap: the blocks of a record page.
  
  - Stat: a number with a label, a change told in words and by an arrow (`delta`, `deltaFormat`, `goodDirection`), a comparison, a sparkline (`trend`), a progress bar, a loading state, and a card that can be a link or a button. It renders in a Server Component.
  - EmptyState: a title, a description and actions for a place with nothing in it, as a glass disc (`variant="disc"`) or a compact row (`variant="row"`), in three sizes and two tones, with a heading level of your choice. It renders in a Server Component.
  - Rating: stars that are native radios, with a preview under the pointer, half stars (`precision={0.5}`), a word for each level, Space on the chosen star to clear it, forms and Field, and a read-only image for an average such as 4.3.
  - DescriptionList and DescriptionItem: a real `<dl>` of labels and values, with rules (`divided`) or bands (`inset`), and one to three columns that become one on a narrow list.
  - InlineEdit: a value that becomes a field when it is pressed. Enter saves, Esc cancels, leaving saves; `onSave` may return a promise; `validate`; a textarea, or an editor of your own (Select, DatePicker, NumberInput, Combobox, TagInput). "Saved" shows for a second and is read out.
  - Timeline and TimelineItem: activities on a rail (`rail`), beside a column of times (`gutter`) or as cards (`cards`); grouped by day or month with "Today" and "Yesterday", an upcoming group, times in the locale and zone you give or relative ("5 minutes ago"), and a place for a menu on each item. A Server Component can write the items.
  - DataGrid: `empty`, your own content for a grid with no rows or none that match its filters, which the keyboard reaches.
  - Progress: `valueText`, a value text that a Server Component can pass.
  - Tokens: `--flg-text-lg` (1.25rem), `--flg-text-2xl` (1.75rem) and `--flg-rating-empty`.
  - Docs: the page Examples/Record page, a customer of a CRM and an employee of an HRM built from these blocks.
  
  Two fixes:
  
  - In the batch mode of a DataGrid, a value of a new row that is cleared in one edit and set again in a later one keeps the type `initNewRow` gave it (a `Date` stays a `Date`).
  - Enter in a cell editor of a DataGrid placed inside an element marked `aria-expanded="true"`, such as an open tree item, saves the edit again.
  
  No change breaks existing code.

## 0.6.0

### Minor Changes

- e7315b8: Phase 7 of the roadmap: dates and times.
  
  - TimePicker: a time of day written and typed in the locale ('HH:mm', or 'HH:mm:ss' with `precision="second"`), with a list of times by `step`, `min`, `max` and `isTimeUnavailable`.
  - DateTimePicker: an instant (an ISO 8601 string in UTC) typed and shown in a `timeZone`, with a calendar and a column of times; daylight saving time is handled as Temporal's `'compatible'` does.
  - DateRangePicker: two dates typed in one frame, a calendar of two months, presets, `minDays`, `maxDays` and `allowsUnavailableInRange`; `dateRangePresets()` gives nine common ranges.
  - MonthPicker: a month ('YYYY-MM') typed in the locale or picked from a year of twelve.
  - Calendar takes `numberOfMonths` (1 or 2).
  - DataGrid: a `time` column type (compared by the second, filtered, grouped, totalled with `min` and `max`, edited with a TimePicker); a `between` filter of dates and datetimes in the filter row, with a short field, a range popup and presets (`filterRow={{ datePresets }}`); a time `between` with two TimePickers, across midnight when From is after To; `weekStartsOn`; new labels (`filterRangeName` and seven `controls` words).
  - DataGrid: typing a day in the date filter cell (the DatePicker of a `date` or `datetime` column) and then moving to another cell now leaves the focus where it was moved, in a standard grid and in a virtual one; before, the grid took it back to the filter cell. The new time cells and the ends of the range popup keep the focus the same way.
  - DataGrid: a `Date` held in a `date` column stays a `Date` when its editor is emptied and given a day again before the row is saved, or when the cell is cleared and set again in one batch; before, the day went back as an ISO string.
  - DataGrid: the editor cell of a `date` or `datetime` column keeps its focus frame while the focus is in its calendar or its column of times; Chromium and Safari dropped it as soon as the focus went into the popup.
  
  Two changes of behaviour for an existing grid:
  
  With `editing` on, a `datetime` column now has an editor of its own, a DateTimePicker in the zone the column shows, and writes back the type the row held (a `Date`, a number of milliseconds or an ISO string). Give the column `allowEditing: false` to keep it read-only as before; a column's own `editor` still wins.
  
  In the filter row, the `between` filter of a `date` or `datetime` column is now a short field with a range popup, in place of the grid's popover of two DatePickers with OK and Cancel: an end applies as soon as its input is left, with no OK, and two days typed in the wrong order swap (they used to be applied as typed, and no row matched). The popup shows the nine English presets of `dateRangePresets()` by default, also in a grid whose labels are translated (give `filterRow={{ datePresets: dateRangePresets({ … }) }}` with your words, or `datePresets: false` to turn them off), and the field's name now carries the range once one is set ("Filter Placed, November 5, 2026 to November 6, 2026"), so `getByRole('combobox', { name: 'Filter Placed' })` finds it only while it holds no range.

## 0.5.1

### Patch Changes

- 8c7036d: Two smaller CSS entry points beside `styles.css`: `h2d-glass-ui/core.css` holds everything but the
  DataGrid, and `h2d-glass-ui/data-grid.css`, loaded after it, adds the DataGrid. `styles.css` is
  unchanged.

## 0.5.0

### Minor Changes

- 037cef8: Phase 6 of the roadmap: a data grid, and the small parts it needed.
  
  - Kbd: a key or a combination of keys, written for the platform (`keys="mod+k"` is ⌘K on a Mac and
    Ctrl K elsewhere), in text, in tooltips and in menus.
  - MenuShortcut takes `keys`, so a menu item's shortcut is written for the platform as Kbd is.
  - DialogContent gets `movable` (the user drags the dialog by its header, on screens 640px and wider)
    and `fullScreenOnPhone` (below 640px the dialog fills the screen). `movable` adds one theme token,
    `--flg-dialog-lift-shadow`.
  - DataGrid, with `dataGridColumn` and its types: a grid for data you own. Typed columns, sorting,
    paging, virtual scrolling and a server mode, where you sort, filter and page yourself. Columns
    resize, reorder, pin and hide through a chooser. There are four ways to filter (a search box, a
    filter row, a menu on each header and a filter panel), grouping with totals, master-detail rows
    and row reordering. Five edit modes (cell, row, form, popup and batch) check what is typed with
    rules, send each change to your code and report what failed. The data goes out as a CSV file, and
    the saved-state recipe in the DataGrid page keeps the sort, filter, layout and groups across
    visits. It adds three theme tokens: `--flg-data-grid-pin-bg`, `--flg-data-grid-pin-shadow` and
    `--flg-column-resize-line`.
  
  DataGrid is a client component. Its JavaScript stays out of an app that does not import it.
  
  There are no breaking changes.

## 0.4.0

### Minor Changes

- 21b660e: Phase 5 of the roadmap: the frame of an application, and the widgets of its header.
  
  - AppShell (with AppShellHeader, AppShellSidebar, AppShellMain, AppShellFooter,
    AppShellSidebarTrigger and AppShellBrand): a header, a sidebar, the page and a footer on one grid,
    laid out by CSS alone, so the HTML from the server is right at every width. `layout` puts the
    sidebar full height (`sidebar`) or under a full-width header (`header`). Wide, the sidebar is a
    column that folds into a rail (`collapsed`, `defaultCollapsed`, `onCollapsedChange`; keep it in a
    cookie and the server draws the rail from the first HTML); narrow, it is a sheet with a scrim,
    `inert` behind it, Esc and focus return. It has a skip link, and on a page that has one it keeps
    `scroll-padding-top` of `<html>` equal to the header and the margin of `<body>` at zero.
  - Nav (with NavSection, NavItem and NavGroup): `pill` and `bar`. Items are links (`asChild` takes a
    router's `Link`), can show a count, and groups open from an active child. In a rail an item keeps
    its name and count, with a tooltip, and a group is a flyout.
  - Indicator: a count, a dot or a status on the corner of what it wraps, in four statuses. The number
    is for the eyes: put it in the name of the button.
  - SearchField: a field with a key hint, a clear button and `shortcut` (`/` or `mod+k`); with
    `collapsible` it rests as a button and opens over the header on a narrow screen.
  - ThemeSwitch, ThemeMenuGroup and ThemeScript: a button that goes round Light, Dark and System, the
    same choice as three radio items for a menu, and a script for the `<head>` that sets the stored
    theme on `<html>` before the first paint. They share one `localStorage` key and follow other tabs.
  - UserMenu: the avatar of the person signed in as a menu button, with a header that says who it is;
    `showName` adds their name.
  - List gets `surface`, so a list can sit inside a panel that is already glass.
  - Two new theme tokens: `--flg-indicator-accent` and `--flg-on-status`.
  
  AppShellBrand and Indicator render in a Server Component, and so does ThemeScript. The other parts
  are client components that take server-rendered children: a Server Component page can render the
  whole frame, its navigation included.
  
  There are no breaking changes.

## 0.3.1

### Patch Changes

- 16ffeff: An indeterminate `Progress` with a `status` of `success` or `error` no longer slides: it fills the track in the status colour, and tells screen readers the status through its description (`aria-describedby`) while still having no `aria-valuetext`.

## 0.3.0

### Minor Changes

- 9b0d741: Phase 4 of the roadmap. Six components for showing data and progress, each in three looks chosen
  with `variant`:
  
  - Alert (with AlertTitle, AlertDescription and AlertActions): `stripe`, `tinted` and `plain`.
    It shows a close button when it has `onDismiss`.
  - Progress: `thin`, `glow` and `inline`, determinate or indeterminate, with `status`, `showValue`
    and `getValueText`.
  - Skeleton and SkeletonText: `pulse`, `shimmer` and `glass`.
  - Stepper (with Step): `circles`, `compact` and `bars`, horizontal or vertical. `value` says where
    the process is; with `onValueChange` the steps that can be reached are buttons.
  - List (with ListItem): `inset`, `cards` and `plain`. A row can be a link (`href`, and `renderLink`
    for a router's `Link`) or a button (`onSelect`).
  - Table (with TableHeader, TableBody, TableFooter, TableRow, TableHead, TableCell and
    TableCaption): `lined`, `striped` and `minimal`. It sorts nothing itself: `sort` and `onSort`
    on TableHead show and ask for the direction. The frame scrolls, can keep the heading in view
    with `stickyHeader`, and becomes a named region a keyboard can reach once the table is wider
    than its room.
  
  Alert, Skeleton, Stepper and List render in a Server Component, and so do the parts inside a
  Table. Write the Steps of a Stepper in the component that renders the Stepper.
  
  A label given as `undefined` (or `null`) in `labels` now keeps its default name (NumberInput and
  Toaster), a fix made during phase 4.
  
  There are no breaking changes.

## 0.2.1

### Patch Changes

- ea33f2d: Tooltip: Esc pressed while the pointer is on the trigger now works like a press. Hover does not open
  it again until the pointer leaves the trigger. Browsers report a pointer that rests on the trigger
  as entering it again when the page changes under it (seen in Safari), which brought the tooltip
  straight back.

## 0.2.0

### Minor Changes

- d4e1d30: Phase 3 of the roadmap, completed. New component: FileUpload, a drop zone over the native file
  input, with a list of the files held, checks (`accept`, `maxSize`, `maxFiles`, `validate`) whose
  rejected files stay in the list with their reason, and drag and drop. It submits with a plain form
  (a plain HTML POST needs `encType="multipart/form-data"`) and resets with it.
  
  `form` now reaches the element that submits in NumberInput, Slider, SegmentedControl, Combobox and
  Select, so a control outside its `<form>` submits and resets with it, as TagInput, DatePicker and
  FileUpload already do.
  
  There are no breaking changes.

## 0.1.0

### Minor Changes

- e961b84: First release, completing phase 1 of the roadmap. Components: Surface, Card (with CardHeader,
  CardTitle, CardDescription, CardContent and CardFooter), Button, IconButton, Badge, Avatar,
  Divider, Spinner, Field, Input, Textarea, Checkbox, RadioGroup with Radio, and Switch. Styles ship
  as plain CSS in `h2d-glass-ui/styles.css`, with light and dark themes that follow the operating
  system or `data-flg-theme`.
- 9e2ffcc: Phase 2 of the roadmap. Components: Dialog (with DialogTrigger, DialogContent, DialogHeader,
  DialogTitle, DialogDescription, DialogFooter and DialogClose), Drawer (with the same parts), Popover
  (with PopoverTrigger, PopoverContent and PopoverClose), Tooltip (with TooltipTrigger and
  TooltipContent), DropdownMenu and ContextMenu (with the shared Menu parts: MenuItem,
  MenuCheckboxItem, MenuRadioGroup, MenuRadioItem, MenuGroup, MenuLabel, MenuSeparator, MenuShortcut,
  MenuSub, MenuSubTrigger and MenuSubContent for submenus), Select (single and multiple, with
  SelectItem, SelectGroup and SelectSeparator), Tabs, Accordion,
  Breadcrumb, Pagination (with `renderLink` for the links of a router), and Toast (`toast()` and
  `Toaster`). The overlays are built on the native `<dialog>` element and the Popover API, so there is
  no portal or z-index to manage; the exception is Toast, whose region moves into the host of an open
  Dialog or Drawer so that it can still be seen and clicked.
  
  **Breaking:** the supported browsers now start at Safari and iOS 17.4, the first versions in which
  a dialog's `::backdrop` reads the theme's custom properties.
  
  `asChild` now accepts a child passed from a Server Component.
- Phase 3 of the roadmap, the advanced inputs so far. Components: Slider (single value or range),
  NumberInput, SegmentedControl (with SegmentedControlItem), Combobox (with ComboboxItem,
  ComboboxGroup and ComboboxSeparator), TagInput, Calendar (single day or range) and DatePicker. Each
  except Calendar submits with a plain form and resets with it. Values are numbers and ISO date
  strings (`'YYYY-MM-DD'`), and `null` means no value; dates never move with the time zone. Combobox,
  TagInput and DatePicker speak through a live region of their own, so they are heard inside an open
  Dialog too. `Field` takes an `aside` for content at the right of the label row.
  
  There are no breaking changes.
