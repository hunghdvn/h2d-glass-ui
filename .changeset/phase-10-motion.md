---
'h2d-glass-ui': minor
---

Phase 10 of the roadmap: motion. The components move when something changes. You write no code for it, and no prop and no export has changed. The page [Motion](https://hunghdvn.github.io/h2d-glass-ui/?path=/docs/docs-motion--docs) shows it and has the details.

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
